"""Read-only data for the dashboard."""
from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from .models import (Announcement, Attendance, AuditLog, Event, Profile, Role, Shift,
                     Signup, Zone)
from .services import role_of

BADGES = [("first_step", "shifts", 1), ("regular", "shifts", 3),
          ("ten_hours", "hours", 10), ("champion", "hours", 25)]


def hours_of(shift):
    return (shift.end - shift.start).total_seconds() / 3600.0


def attended(user):
    return list(Attendance.objects.filter(present=True, signup__volunteer=user)
                .select_related("signup__shift__event").order_by("signup__shift__start"))


def leaderboard():
    totals = {}
    rows = Attendance.objects.filter(present=True).select_related("signup__volunteer",
                                                                  "signup__shift")
    for row in rows:
        person = row.signup.volunteer
        entry = totals.setdefault(person.pk, {"name": person.get_username(),
                                              "hours": 0.0, "shifts": 0})
        entry["hours"] += hours_of(row.signup.shift)
        entry["shifts"] += 1
    ranked = sorted(totals.values(), key=lambda e: (-e["hours"], e["name"]))[:10]
    for entry in ranked:
        entry["hours"] = round(entry["hours"], 1)
    return ranked


def charts():
    live = list(Shift.objects.filter(status=Shift.PUBLISHED).annotate(
        used=Count("signups", filter=Q(signups__status__in=Signup.HOLDS_SEAT))))
    filled = sum(s.used for s in live)
    capacity = sum(s.capacity for s in live)

    zones = Zone.objects.annotate(total=Count(
        "shifts__signups__volunteer", distinct=True,
        filter=Q(shifts__signups__status__in=Signup.HOLDS_SEAT,
                 shifts__status=Shift.PUBLISHED))).order_by("name")

    today = timezone.localdate()
    days = [today - timedelta(days=n) for n in range(13, -1, -1)]
    counts = {day: 0 for day in days}
    since = timezone.now() - timedelta(days=15)
    for created in Signup.objects.filter(created_at__gte=since).values_list("created_at", flat=True):
        day = timezone.localtime(created).date()
        if day in counts:
            counts[day] += 1

    events = []
    for event in Event.objects.order_by("id"):
        marks = Attendance.objects.filter(signup__shift__event=event)
        present = marks.filter(present=True).count()
        absent = marks.filter(present=False).count()
        if present or absent:
            events.append({"name": event.name, "present": present, "absent": absent})
    return {
        "seats": {"filled": filled, "empty": max(capacity - filled, 0)},
        "zones": [{"name": z.name, "total": z.total} for z in zones],
        "daily": [{"day": d.isoformat(), "total": counts[d]} for d in days],
        "attendance": events[-8:],
    }


def state(user, params):
    """Everything one dashboard needs, filtered by role and search box."""
    role = role_of(user)
    profile = Profile.objects.filter(user=user).first()
    manager = role in (Role.ORGANIZER, Role.ADMIN)
    lead_zone = profile.zone_id if profile and role == Role.ZONE_LEAD else None

    shifts = Shift.objects.select_related("event", "zone").annotate(
        used=Count("signups", filter=Q(signups__status__in=Signup.HOLDS_SEAT)),
        waiting=Count("signups", filter=Q(signups__status=Signup.WAITLISTED))
    ).order_by("start", "id")
    if not manager:
        shifts = shifts.exclude(status=Shift.DRAFT)

    # Server-side search and filters
    text = params.get("q", "").strip()[:60]
    if text:
        shifts = shifts.filter(Q(title__icontains=text) | Q(event__name__icontains=text) |
                               Q(zone__name__icontains=text))
    if params.get("zone", "").isdigit():
        shifts = shifts.filter(zone_id=int(params["zone"]))
    if params.get("when", "upcoming") == "upcoming":
        shifts = shifts.filter(end__gte=timezone.now())
    elif params.get("when") == "past":
        shifts = shifts.filter(end__lt=timezone.now())

    mine = {s.shift_id: s for s in
            Signup.objects.filter(volunteer=user).select_related("attendance")}

    def shift_json(shift, used, waiting):
        signup = mine.get(shift.pk)
        free = max(shift.capacity - used, 0)
        data = {
            "id": shift.pk, "title": shift.title, "event": shift.event.name,
            "event_id": shift.event_id, "zone": shift.zone.name, "zone_id": shift.zone_id,
            "start": shift.start.isoformat(), "end": shift.end.isoformat(),
            "capacity": shift.capacity, "used": used, "free": free, "waiting": waiting,
            "needs_approval": shift.needs_approval, "status": shift.status,
            "version": shift.version,
            "mine": signup.status if signup else "",
            "can_manage": manager or shift.zone_id == lead_zone,
        }
        if signup and signup.status == Signup.APPROVED:
            data["token"] = str(signup.token)
        if data["can_manage"]:
            people = shift.signups.select_related("volunteer", "attendance").filter(
                status__in=Signup.ACTIVE).order_by("queued_at", "id")
            data["people"] = [{
                "id": p.pk, "name": p.volunteer.get_username(), "status": p.status,
                "present": p.attendance.present if hasattr(p, "attendance") else None,
            } for p in people]
        return data

    shift_list = [shift_json(s, s.used, s.waiting) for s in shifts[:100]]
    if params.get("open") == "1":
        shift_list = [s for s in shift_list if s["free"] > 0 and s["status"] == "published"]

    my_rows = (Signup.objects.filter(volunteer=user, status__in=Signup.ACTIVE)
               .select_related("shift__event", "shift__zone").order_by("shift__start"))
    schedule = []
    for row in my_rows:
        s = row.shift
        schedule.append({"id": s.pk, "title": s.title, "start": s.start.isoformat(),
                         "end": s.end.isoformat(), "status": row.status,
                         "cancelled": s.status == Shift.CANCELLED, "zone": s.zone.name})

    done = attended(user)
    hours = round(sum(hours_of(a.signup.shift) for a in done), 1)
    values = {"shifts": len(done), "hours": hours}
    marks = Attendance.objects.all() if manager else Attendance.objects.filter(
        signup__volunteer=user)
    if lead_zone:
        marks = Attendance.objects.filter(signup__shift__zone_id=lead_zone)
    total_marks = marks.count()

    notes = user.notifications.all()[:30]
    # Reminders for approved shifts starting in the next 24 hours.
    now = timezone.now()
    soon_ids = {row.shift_id for row in my_rows
                if row.status == Signup.APPROVED and row.shift.status == Shift.PUBLISHED
                and now < row.shift.start <= now + timedelta(hours=24)}
    reminders = [row for row in schedule if row["id"] in soon_ids]

    data = {
        "now": timezone.now().isoformat(),
        "user": {"name": user.get_username(), "role": role,
                 "zone": profile.zone_id if profile else None},
        "shifts": shift_list,
        "schedule": schedule,
        "reminders": reminders,
        "notifications": [{"id": n.pk, "kind": n.kind, "detail": n.detail, "read": n.is_read,
                           "at": n.created_at.isoformat()} for n in notes],
        "unread": user.notifications.filter(is_read=False).count(),
        "announcements": [{"message": a.message, "at": a.created_at.isoformat()}
                          for a in Announcement.objects.all()[:5]],
        "me": {"hours": hours, "shifts": len(done),
               "badges": [{"code": c, "earned": values[k] >= need, "need": need, "unit": k}
                          for c, k, need in BADGES],
               "history": [{"title": a.signup.shift.title, "event": a.signup.shift.event.name,
                            "start": a.signup.shift.start.isoformat(),
                            "hours": round(hours_of(a.signup.shift), 1)} for a in done]},
        "totals": {
            "volunteers": Profile.objects.filter(role=Role.VOLUNTEER).count(),
            "available": Shift.objects.filter(status=Shift.PUBLISHED,
                                              end__gte=timezone.now()).count(),
            "completed": Shift.objects.filter(status=Shift.PUBLISHED,
                                              end__lt=timezone.now()).count(),
            "attendance": round(100.0 * marks.filter(present=True).count() / total_marks)
            if total_marks else None,
        },
        "leaderboard": leaderboard(),
        "charts": charts(),
        "zones": list(Zone.objects.order_by("name").values("id", "name")),
        "events": list(Event.objects.order_by("name").values("id", "name")),
    }
    if role == Role.ADMIN:
        data["users"] = [{"id": p.pk, "name": p.user.get_username(), "role": p.role,
                          "requested": p.requested_role, "zone": p.zone_id}
                         for p in Profile.objects.select_related("user").order_by("user__username")]
    if manager:
        data["audit"] = [{
            "at": a.created_at.isoformat(), "actor": a.actor.get_username() if a.actor else "-",
            "action": a.action, "target": a.target, "old": a.old_state, "new": a.new_state,
            "result": a.result} for a in AuditLog.objects.select_related("actor")[:50]]
    return data
