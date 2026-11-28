from datetime import timedelta

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from roster.models import (Announcement, Attendance, Event, Notification, Profile, Role,
                           Shift, Signup, WriteLock, Zone)
from roster.services import audit

PASSWORD = "Demo@12345"  # demo accounts only


class Command(BaseCommand):
    help = "Create synthetic demo data (safe to run once on an empty database)."

    @transaction.atomic
    def handle(self, *args, **options):
        from django.conf import settings
        if not settings.DEBUG:
            raise CommandError("Demo accounts are only created when DEBUG=1.")
        if Shift.objects.exists():
            self.stdout.write("Data already exists. Nothing changed.")
            return
        WriteLock.objects.get_or_create(pk=1)
        zones = [Zone.objects.create(name=n) for n in
                 ("Main Gate", "Food Court", "First Aid", "Stage")]

        def person(name, role=Role.VOLUNTEER, zone=None, superuser=False):
            user = User.objects.create_user(name, password=PASSWORD,
                                            is_staff=superuser, is_superuser=superuser)
            Profile.objects.create(user=user, role=role, zone=zone)
            return user

        person("admin", Role.ADMIN, superuser=True)
        organizer = person("organizer", Role.ORGANIZER)
        lead = person("lead", Role.ZONE_LEAD, zones[0])
        people = [person(n) for n in ("arun", "divya", "karthik", "meena", "priya",
                                      "rahul", "sanjay", "swetha")]
        events = [Event.objects.create(name=n) for n in
                  ("Beach Clean Drive", "Book Fair", "City Marathon")]
        now = timezone.now().replace(minute=0, second=0, microsecond=0)

        def shift(event, zone, title, hours_from_now, length=3, capacity=5,
                  approval=False, status=Shift.PUBLISHED):
            start = now + timedelta(hours=hours_from_now)
            return Shift.objects.create(
                event=events[event], zone=zones[zone], title=title, start=start,
                end=start + timedelta(hours=length), capacity=capacity,
                needs_approval=approval, status=status)

        def join(item, user, status=Signup.APPROVED, days_ago=0):
            row = Signup.objects.create(shift=item, volunteer=user, status=status,
                                        queued_at=timezone.now() - timedelta(days=days_ago))
            Signup.objects.filter(pk=row.pk).update(
                created_at=timezone.now() - timedelta(days=days_ago))
            audit(user, "signup", "signup:%s" % row.pk, None,
                  {"status": status, "shift": item.pk, "source": "seed"})
            return row

        # Finished shifts with attendance
        past = [shift(0, 0, "Beach Entry Desk", -240, 4, 8),
                shift(1, 1, "Book Stall Helper", -168, 5, 8),
                shift(2, 2, "Medical Support", -72, 6, 8),
                shift(0, 3, "Stage Setup", -48, 4, 8)]
        for index, item in enumerate(past):
            for number, user in enumerate(people[:6]):
                row = join(item, user, days_ago=12 - index * 2 - number % 3)
                Attendance.objects.create(signup=row, present=(number + index) % 5 != 0,
                                          method="manual", marked_by=lead)

        running = shift(2, 0, "Gate Check-in (running now)", 0, 3, 4)
        for user in people[:2]:
            join(running, user, days_ago=2)
        a = shift(0, 0, "Welcome Desk", 5, 3, 5)
        b = shift(1, 1, "Food Distribution", 26, 4, 3)
        c = shift(2, 2, "First Aid Helper", 27, 3, 4, approval=True)
        d = shift(2, 3, "Stage Crew", 50, 5, 2)
        e = shift(1, 0, "Visitor Guide", 74, 4, 6)
        shift(0, 1, "Water Station", 98, 3, 4)
        shift(2, 3, "Prize Ceremony", 122, 2, 3, status=Shift.DRAFT)
        for number, user in enumerate(people[:3]):
            join(a, user, days_ago=number)
        for number, user in enumerate(people[2:5]):
            join(b, user, days_ago=number + 1)
        join(b, people[0], Signup.WAITLISTED)
        join(c, people[5], Signup.PENDING)
        join(c, people[6], Signup.PENDING, 1)
        for user in people[:2]:
            join(d, user, days_ago=4)
        join(d, people[2], Signup.WAITLISTED, 3)
        join(e, people[7], days_ago=6)

        Announcement.objects.create(created_by=organizer,
                                    message="Please arrive 15 minutes before your shift.")
        for user in people:
            Notification.objects.create(user=user, kind="announcement",
                                        detail="Please arrive 15 minutes before your shift.")
        self.stdout.write(self.style.SUCCESS(
            "Demo data ready. Users: admin, organizer, lead, arun. Password: " + PASSWORD))
