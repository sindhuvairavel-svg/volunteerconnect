"""All business rules live here. Views never change roster data directly."""
import json
from datetime import timedelta

from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from .models import (Announcement, Attendance, AuditLog, Event, Notification, Profile,
                     ProcessedRequest, Role, Shift, Signup, WriteLock, Zone)

CHECKIN_EARLY = timedelta(minutes=60)
CHECKIN_LATE = timedelta(hours=12)


class RuleError(Exception):
    def __init__(self, code, status=409, extra=None):
        super().__init__(code)
        self.code, self.status, self.extra = code, status, extra or {}


# ---------- helpers ----------
def role_of(user):
    if user.is_superuser:
        return Role.ADMIN
    profile = Profile.objects.filter(user=user).first()
    return profile.role if profile else Role.VOLUNTEER


def require(user, *roles):
    if role_of(user) not in roles:
        raise RuleError("forbidden", 403)


def can_manage_shift(user, shift):
    """Organizer/admin: every shift. Zone lead: only shifts in their own zone."""
    role = role_of(user)
    if role in (Role.ORGANIZER, Role.ADMIN):
        return True
    return (role == Role.ZONE_LEAD and
            Profile.objects.filter(user=user, zone_id=shift.zone_id).exists())


def audit(actor, action, target, old=None, new=None, result="accepted"):
    AuditLog.objects.create(
        actor=actor, action=action, target=target, result=result,
        old_state=json.dumps(old, default=str) if old is not None else "",
        new_state=json.dumps(new, default=str) if new is not None else "")


def notify(user, kind, detail=""):
    Notification.objects.create(user=user, kind=kind, detail=detail[:300])


def lock():
    """Must be the first query inside a transaction.

    Writing to one row makes SQLite take its write lock (and PostgreSQL a row
    lock) before we read seat counts, so two requests cannot both see the last
    free seat.
    """
    if not WriteLock.objects.filter(pk=1).update(counter=F("counter") + 1):
        WriteLock.objects.get_or_create(pk=1)


def run_once(user, key, action, target, func):
    """Run a change atomically, once per request key, and audit rejections."""
    try:
        with transaction.atomic():
            lock()
            if key:
                done = ProcessedRequest.objects.filter(user=user, key=key).first()
                if done:
                    return json.loads(done.response)
            result = func() or {}
            if key:
                ProcessedRequest.objects.create(user=user, key=key, response=json.dumps(result))
            return result
    except RuleError as error:
        # The change was rolled back; record the refusal separately.
        if error.code != "confirm_needed":
            audit(user, action, target, result="rejected: " + error.code)
        raise


def get_shift(pk):
    shift = Shift.objects.select_related("event", "zone").filter(pk=pk).first()
    if not shift:
        raise RuleError("not_found", 404)
    return shift


def taken(shift):
    return shift.signups.filter(status__in=Signup.HOLDS_SEAT).count()


def clashing(volunteer, shift):
    """Another seat-holding signup whose time overlaps this shift, or None."""
    return (Signup.objects.select_related("shift")
            .filter(volunteer=volunteer, status__in=Signup.HOLDS_SEAT,
                    shift__start__lt=shift.end, shift__end__gt=shift.start)
            .exclude(shift__pk=shift.pk)
            .exclude(shift__status=Shift.CANCELLED).first())


def label(shift):
    return "%s | %s" % (shift.title, timezone.localtime(shift.start).strftime("%d %b %H:%M"))


def set_status(actor, signup, status, action):
    old = signup.status
    signup.status = status
    signup.save()
    audit(actor, action, "signup:%s" % signup.pk, {"status": old},
          {"status": status, "shift": signup.shift_id, "volunteer": signup.volunteer_id})


def promote(actor, shift):
    """Give free seats to the waitlist, oldest first, skipping time clashes."""
    if shift.status != Shift.PUBLISHED or shift.end <= timezone.now():
        return
    free = shift.capacity - taken(shift)
    waiting = shift.signups.filter(status=Signup.WAITLISTED).order_by("queued_at", "id")
    for signup in waiting:
        if free <= 0:
            break
        if clashing(signup.volunteer, shift):
            continue
        status = Signup.PENDING if shift.needs_approval else Signup.APPROVED
        set_status(actor, signup, status, "waitlist_promote")
        notify(signup.volunteer, "promoted", label(shift))
        free -= 1


# ---------- volunteer actions ----------
def sign_up(user, shift_id, key=""):
    def work():
        require(user, Role.VOLUNTEER)
        shift = get_shift(shift_id)
        if shift.status != Shift.PUBLISHED:
            raise RuleError("not_open")
        if shift.end <= timezone.now():
            raise RuleError("shift_over")
        signup = Signup.objects.filter(shift=shift, volunteer=user).first()
        if signup and signup.status in Signup.ACTIVE:
            raise RuleError("duplicate")
        if signup and signup.status == Signup.REJECTED:
            raise RuleError("was_rejected")
        other = clashing(user, shift)
        if other:
            raise RuleError("overlap", extra={"other": label(other.shift)})
        if taken(shift) >= shift.capacity:
            status = Signup.WAITLISTED
        else:
            status = Signup.PENDING if shift.needs_approval else Signup.APPROVED
        old = signup.status if signup else None
        if not signup:
            signup = Signup(shift=shift, volunteer=user)
        signup.status, signup.queued_at = status, timezone.now()
        signup.save()
        audit(user, "signup", "signup:%s" % signup.pk, {"status": old},
              {"status": status, "shift": shift.pk})
        notify(user, "signup_" + status, label(shift))
        return {"status": status}
    return run_once(user, key, "signup", "shift:%s" % shift_id, work)


def withdraw(user, shift_id, key=""):
    def work():
        shift = get_shift(shift_id)
        signup = Signup.objects.filter(shift=shift, volunteer=user,
                                       status__in=Signup.ACTIVE).first()
        if not signup:
            raise RuleError("not_signed_up")
        if shift.start <= timezone.now():
            raise RuleError("already_started")
        set_status(user, signup, Signup.WITHDRAWN, "withdraw")
        notify(user, "withdrawn", label(shift))
        promote(user, shift)
        # Leaving may remove a time clash that held back another waiting signup.
        for other in Signup.objects.select_related("shift").filter(
                volunteer=user, status=Signup.WAITLISTED).order_by("queued_at"):
            promote(user, other.shift)
        return {"status": Signup.WITHDRAWN}
    return run_once(user, key, "withdraw", "shift:%s" % shift_id, work)


# ---------- organizer / zone lead ----------
def decide(user, signup_id, approve, key=""):
    def work():
        signup = Signup.objects.select_related("shift").filter(pk=signup_id).first()
        if not signup:
            raise RuleError("not_found", 404)
        shift = signup.shift
        if not can_manage_shift(user, shift):
            raise RuleError("forbidden", 403)
        if signup.status != Signup.PENDING:
            raise RuleError("not_pending")
        if shift.status != Shift.PUBLISHED:
            raise RuleError("not_open")
        if approve:
            if clashing(signup.volunteer, shift):
                raise RuleError("overlap")
            set_status(user, signup, Signup.APPROVED, "approve")
            notify(signup.volunteer, "approved", label(shift))
        else:
            set_status(user, signup, Signup.REJECTED, "reject")
            notify(signup.volunteer, "rejected", label(shift))
            promote(user, shift)
        return {"status": signup.status}
    return run_once(user, key, "decide", "signup:%s" % signup_id, work)


def clean_shift_data(data):
    title = str(data.get("title", "")).strip()
    try:
        start = parse_datetime(str(data.get("start", "")))
        end = parse_datetime(str(data.get("end", "")))
        capacity = int(data.get("capacity"))
        zone = Zone.objects.get(pk=int(data.get("zone")))
        event = Event.objects.get(pk=int(data.get("event")))
    except (TypeError, ValueError, Zone.DoesNotExist, Event.DoesNotExist):
        raise RuleError("invalid", 400)
    if not title or len(title) > 120 or not start or not end or not 1 <= capacity <= 1000:
        raise RuleError("invalid", 400)
    if timezone.is_naive(start):
        start = timezone.make_aware(start)
    if timezone.is_naive(end):
        end = timezone.make_aware(end)
    if end <= start:
        raise RuleError("bad_time", 400)
    return {"title": title, "start": start, "end": end, "capacity": capacity,
            "zone": zone, "event": event,
            "needs_approval": bool(data.get("needs_approval"))}


def snapshot(shift):
    return {"title": shift.title, "start": shift.start, "end": shift.end,
            "capacity": shift.capacity, "zone": shift.zone_id, "status": shift.status,
            "needs_approval": shift.needs_approval, "version": shift.version}


def create_shift(user, data, key=""):
    def work():
        require(user, Role.ORGANIZER, Role.ADMIN)
        shift = Shift.objects.create(**clean_shift_data(data))
        audit(user, "shift_create", "shift:%s" % shift.pk, None, snapshot(shift))
        return {"id": shift.pk}
    return run_once(user, key, "shift_create", "shift:new", work)


def update_shift(user, shift_id, data, key=""):
    """Edit a shift. Signups are never deleted.

    If the new capacity is too small, the newest signups move to the waitlist
    (the organizer must confirm first). If the new time clashes with someone's
    other shift, their signup here moves to the waitlist.
    """
    def work():
        require(user, Role.ORGANIZER, Role.ADMIN)
        shift = get_shift(shift_id)
        if shift.status == Shift.CANCELLED:
            raise RuleError("cancelled")
        if str(data.get("version")) != str(shift.version):
            raise RuleError("stale")
        clean = clean_shift_data(data)
        old = snapshot(shift)
        time_changed = (clean["start"], clean["end"]) != (shift.start, shift.end)
        changed = time_changed or clean["zone"] != shift.zone or clean["title"] != shift.title
        for field, value in clean.items():
            setattr(shift, field, value)

        holders = list(shift.signups.select_related("volunteer")
                       .filter(status__in=Signup.HOLDS_SEAT).order_by("queued_at", "id"))
        clashes = [s for s in holders if time_changed and clashing(s.volunteer, shift)]
        rest = [s for s in holders if s not in clashes]
        # Keep approved people first, then the earliest to sign up.
        rest.sort(key=lambda s: (s.status != Signup.APPROVED, s.queued_at, s.pk))
        extra = rest[shift.capacity:]
        moved = clashes + extra
        if moved and not data.get("confirm"):
            raise RuleError("confirm_needed", extra={
                "moved": [s.volunteer.get_username() for s in moved]})

        shift.version += 1
        shift.save()
        audit(user, "shift_update", "shift:%s" % shift.pk, old, snapshot(shift))
        for signup in moved:
            set_status(user, signup, Signup.WAITLISTED, "moved_to_waitlist")
            notify(signup.volunteer, "moved_clash" if signup in clashes else "moved_capacity",
                   label(shift))
        if changed:
            for signup in shift.signups.filter(status__in=Signup.ACTIVE):
                notify(signup.volunteer, "schedule_changed", label(shift))
        promote(user, shift)
        return {"id": shift.pk, "moved": len(moved)}
    return run_once(user, key, "shift_update", "shift:%s" % shift_id, work)


def set_shift_status(user, shift_id, status, key=""):
    def work():
        require(user, Role.ORGANIZER, Role.ADMIN)
        shift = get_shift(shift_id)
        allowed = {Shift.DRAFT: (Shift.PUBLISHED, Shift.CANCELLED),
                   Shift.PUBLISHED: (Shift.CANCELLED,), Shift.CANCELLED: ()}
        if status not in allowed[shift.status]:
            raise RuleError("bad_transition")
        old = snapshot(shift)
        shift.status = status
        shift.version += 1
        shift.save()
        audit(user, "shift_" + status, "shift:%s" % shift.pk, old, snapshot(shift))
        if status == Shift.CANCELLED:
            for signup in shift.signups.filter(status__in=Signup.ACTIVE):
                notify(signup.volunteer, "cancelled", label(shift))
        return {"status": status}
    return run_once(user, key, "shift_status", "shift:%s" % shift_id, work)


def create_event(user, data, key=""):
    def work():
        require(user, Role.ORGANIZER, Role.ADMIN)
        name = str(data.get("name", "")).strip()
        if not name or len(name) > 120:
            raise RuleError("invalid", 400)
        event = Event.objects.create(name=name)
        audit(user, "event_create", "event:%s" % event.pk, None, {"name": name})
        return {"id": event.pk}
    return run_once(user, key, "event_create", "event:new", work)


def announce(user, message, key=""):
    def work():
        require(user, Role.ORGANIZER, Role.ADMIN)
        text = str(message).strip()
        if not text or len(text) > 300:
            raise RuleError("invalid", 400)
        item = Announcement.objects.create(message=text, created_by=user)
        for person in User.objects.filter(is_active=True).exclude(pk=user.pk):
            notify(person, "announcement", text)
        audit(user, "announce", "announcement:%s" % item.pk, None, {"message": text})
        return {"id": item.pk}
    return run_once(user, key, "announce", "announcement:new", work)


def mark_attendance(user, signup_id, present, method="manual", key=""):
    def work():
        signup = Signup.objects.select_related("shift").filter(pk=signup_id).first()
        if not signup:
            raise RuleError("not_found", 404)
        shift = signup.shift
        if not can_manage_shift(user, shift):
            raise RuleError("forbidden", 403)
        if signup.status != Signup.APPROVED or shift.status != Shift.PUBLISHED:
            raise RuleError("not_approved")
        now = timezone.now()
        if now < shift.start - CHECKIN_EARLY or (present and now > shift.end + CHECKIN_LATE):
            raise RuleError("checkin_closed")
        if not present and now < shift.start:
            raise RuleError("checkin_closed")
        record = Attendance.objects.filter(signup=signup).first()
        if record and (method == "qr" or record.present == present):
            raise RuleError("already_marked")
        old = {"present": record.present} if record else None
        Attendance.objects.update_or_create(
            signup=signup, defaults={"present": present, "method": method, "marked_by": user})
        audit(user, "attendance", "signup:%s" % signup.pk, old,
              {"present": present, "method": method})
        notify(signup.volunteer, "checked_in" if present else "marked_absent", label(shift))
        return {"present": present}
    return run_once(user, key, "attendance", "signup:%s" % signup_id, work)


def set_role(user, profile_id, role, zone_id, key=""):
    def work():
        require(user, Role.ADMIN)
        profile = Profile.objects.filter(pk=profile_id).first()
        if not profile or role not in Role.values:
            raise RuleError("invalid", 400)
        zone = Zone.objects.filter(pk=zone_id).first() if str(zone_id).isdigit() else None
        if role == Role.ZONE_LEAD and not zone:
            raise RuleError("zone_needed", 400)
        old = {"role": profile.role, "zone": profile.zone_id}
        profile.role, profile.requested_role = role, ""
        profile.zone = zone if role == Role.ZONE_LEAD else None
        profile.save()
        if role != Role.VOLUNTEER:
            # Free the seats this person held as a volunteer.
            future = Signup.objects.select_related("shift").filter(
                volunteer=profile.user, status__in=Signup.ACTIVE,
                shift__start__gt=timezone.now())
            for signup in list(future):
                set_status(user, signup, Signup.WITHDRAWN, "role_change_withdraw")
                promote(user, signup.shift)
        audit(user, "role_change", "profile:%s" % profile.pk, old,
              {"role": role, "zone": profile.zone_id})
        notify(profile.user, "role_changed", role)
        return {"role": role}
    return run_once(user, key, "role_change", "profile:%s" % profile_id, work)
