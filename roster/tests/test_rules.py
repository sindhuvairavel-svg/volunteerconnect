import json
import threading
from datetime import timedelta

from django.contrib.auth.models import User
from django.db import connection
from django.test import TestCase, TransactionTestCase
from django.utils import timezone

from roster import pdf, qr, services
from roster.models import (Attendance, AuditLog, Event, Profile, Role, Shift, Signup,
                           WriteLock, Zone)

PASSWORD = "Test@pass123"


class Fixtures:
    def setup_data(self):
        WriteLock.objects.get_or_create(pk=1)
        self.zone = Zone.objects.create(name="Gate")
        self.other_zone = Zone.objects.create(name="Stage")
        self.event = Event.objects.create(name="Fair")
        self.v1 = self.person("v1")
        self.v2 = self.person("v2")
        self.v3 = self.person("v3")
        self.org = self.person("org", Role.ORGANIZER)
        self.lead = self.person("lead", Role.ZONE_LEAD, self.other_zone)

    def person(self, name, role=Role.VOLUNTEER, zone=None):
        user = User.objects.create_user(name, password=PASSWORD)
        Profile.objects.create(user=user, role=role, zone=zone)
        return user

    def shift(self, start=24, hours=2, capacity=2, **extra):
        begin = timezone.now() + timedelta(hours=start)
        values = dict(event=self.event, zone=self.zone, title="Desk", start=begin,
                      end=begin + timedelta(hours=hours), capacity=capacity,
                      status=Shift.PUBLISHED)
        values.update(extra)
        return Shift.objects.create(**values)

    def status(self, shift, user):
        return Signup.objects.get(shift=shift, volunteer=user).status

    def form(self, shift, **changes):
        data = {"title": shift.title, "start": shift.start.isoformat(),
                "end": shift.end.isoformat(), "capacity": shift.capacity,
                "zone": shift.zone_id, "event": shift.event_id, "version": shift.version}
        data.update(changes)
        return data

    def refused(self, code, func, *args):
        with self.assertRaises(services.RuleError) as caught:
            func(*args)
        self.assertEqual(caught.exception.code, code)


class RuleTests(Fixtures, TestCase):
    def setUp(self):
        self.setup_data()

    def test_signup_is_approved_and_audited(self):
        shift = self.shift()
        services.sign_up(self.v1, shift.pk)
        self.assertEqual(self.status(shift, self.v1), "approved")
        self.assertTrue(AuditLog.objects.filter(action="signup", result="accepted").exists())

    def test_duplicate_signup_refused_and_audited(self):
        shift = self.shift()
        services.sign_up(self.v1, shift.pk)
        self.refused("duplicate", services.sign_up, self.v1, shift.pk)
        self.assertEqual(Signup.objects.count(), 1)
        self.assertTrue(AuditLog.objects.filter(result="rejected: duplicate").exists())

    def test_same_request_id_runs_once(self):
        shift = self.shift()
        first = services.sign_up(self.v1, shift.pk, "abc")
        second = services.sign_up(self.v1, shift.pk, "abc")
        self.assertEqual(first, second)
        self.assertEqual(Signup.objects.count(), 1)

    def test_overlap_refused(self):
        one, two = self.shift(24, 3), self.shift(25, 3)
        services.sign_up(self.v1, one.pk)
        self.refused("overlap", services.sign_up, self.v1, two.pk)

    def test_back_to_back_allowed(self):
        one = self.shift(24, 2)
        two = self.shift(30, 2)
        Shift.objects.filter(pk=two.pk).update(start=one.end,
                                               end=one.end + timedelta(hours=2))
        services.sign_up(self.v1, one.pk)
        self.assertEqual(services.sign_up(self.v1, two.pk)["status"], "approved")

    def test_full_shift_goes_to_waitlist_then_promotes(self):
        shift = self.shift(capacity=1)
        services.sign_up(self.v1, shift.pk)
        services.sign_up(self.v2, shift.pk)
        self.assertEqual(self.status(shift, self.v2), "waitlisted")
        services.withdraw(self.v1, shift.pk)
        self.assertEqual(self.status(shift, self.v2), "approved")

    def test_withdraw_then_rejoin_keeps_one_row(self):
        shift = self.shift()
        services.sign_up(self.v1, shift.pk)
        services.withdraw(self.v1, shift.pk)
        services.sign_up(self.v1, shift.pk)
        self.assertEqual(Signup.objects.count(), 1)

    def test_draft_shift_refused(self):
        shift = self.shift(status=Shift.DRAFT)
        self.refused("not_open", services.sign_up, self.v1, shift.pk)

    def test_approval_flow(self):
        shift = self.shift(needs_approval=True)
        services.sign_up(self.v1, shift.pk)
        row = Signup.objects.get()
        self.assertEqual(row.status, "pending")
        self.refused("forbidden", services.decide, self.v2, row.pk, True)
        self.refused("forbidden", services.decide, self.lead, row.pk, True)  # other zone
        services.decide(self.org, row.pk, True)
        self.assertEqual(self.status(shift, self.v1), "approved")

    def test_capacity_reduction_needs_confirm_and_keeps_history(self):
        shift = self.shift(capacity=2)
        services.sign_up(self.v1, shift.pk)
        services.sign_up(self.v2, shift.pk)
        before = AuditLog.objects.count()
        self.refused("confirm_needed", services.update_shift, self.org, shift.pk,
                     self.form(shift, capacity=1))
        self.assertEqual(Shift.objects.get(pk=shift.pk).capacity, 2)
        services.update_shift(self.org, shift.pk, self.form(shift, capacity=1, confirm=True))
        self.assertEqual(self.status(shift, self.v1), "approved")
        self.assertEqual(self.status(shift, self.v2), "waitlisted")
        self.assertEqual(Signup.objects.count(), 2)
        self.assertGreater(AuditLog.objects.count(), before)

    def test_time_change_removes_clash(self):
        one, two = self.shift(24, 2), self.shift(48, 2)
        services.sign_up(self.v1, one.pk)
        services.sign_up(self.v1, two.pk)
        services.update_shift(self.org, two.pk, self.form(
            two, start=one.start.isoformat(), end=one.end.isoformat(), confirm=True))
        self.assertEqual(self.status(two, self.v1), "waitlisted")

    def test_stale_edit_refused(self):
        shift = self.shift()
        self.refused("stale", services.update_shift, self.org, shift.pk,
                     self.form(shift, version=99))

    def test_cancel_keeps_signups_and_notifies(self):
        shift = self.shift()
        services.sign_up(self.v1, shift.pk)
        services.set_shift_status(self.org, shift.pk, "cancelled")
        self.assertEqual(Signup.objects.count(), 1)
        self.assertTrue(self.v1.notifications.filter(kind="cancelled").exists())

    def test_attendance_once_and_only_by_manager(self):
        shift = self.shift(start=0, hours=2)
        services.sign_up(self.v1, shift.pk)
        row = Signup.objects.get()
        self.refused("forbidden", services.mark_attendance, self.v1, row.pk, True)
        services.mark_attendance(self.org, row.pk, True, "qr")
        self.refused("already_marked", services.mark_attendance, self.org, row.pk, True, "qr")
        self.assertEqual(Attendance.objects.count(), 1)

    def test_early_checkin_refused(self):
        shift = self.shift(start=24)
        services.sign_up(self.v1, shift.pk)
        self.refused("checkin_closed", services.mark_attendance, self.org,
                     Signup.objects.get().pk, True)

    def test_only_admin_changes_roles(self):
        profile = Profile.objects.get(user=self.v1)
        self.refused("forbidden", services.set_role, self.org, profile.pk, "admin", None)

    def test_pdf_and_qr(self):
        self.assertTrue(pdf.certificate("v1", 4, 1, "today").startswith(b"%PDF"))
        self.assertIn("<svg", qr.svg("http://127.0.0.1:8000/checkin/x/"))


class ApiTests(Fixtures, TestCase):
    def setUp(self):
        self.setup_data()

    def post(self, name, data):
        return self.client.post("/api/%s/" % name, json.dumps(data),
                                content_type="application/json")

    def test_login_required(self):
        self.assertEqual(self.client.get("/api/state/").status_code, 401)

    def test_volunteer_cannot_create_shift_by_api(self):
        self.client.login(username="v1", password=PASSWORD)
        shift = self.shift()
        self.assertEqual(self.post("shift_create", self.form(shift)).status_code, 403)

    def test_csrf_enforced(self):
        client = self.client_class(enforce_csrf_checks=True)
        client.login(username="v1", password=PASSWORD)
        self.assertEqual(client.post("/api/signup/", "{}",
                                     content_type="application/json").status_code, 403)

    def test_state_search_and_privacy(self):
        self.shift(title="Water")
        self.shift(title="Secret", status=Shift.DRAFT)
        self.client.login(username="v1", password=PASSWORD)
        data = self.client.get("/api/state/?q=Wat").json()
        self.assertEqual([s["title"] for s in data["shifts"]], ["Water"])
        self.assertNotIn("audit", data)
        self.assertNotIn("people", data["shifts"][0])
        self.assertEqual(len(self.client.get("/api/state/").json()["shifts"]), 1)

    def test_register_cannot_choose_admin(self):
        self.client.post("/register/", {"username": "newbie", "password1": PASSWORD,
                                        "password2": PASSWORD, "requested_role": "admin"})
        profile = Profile.objects.get(user__username="newbie")
        self.assertEqual((profile.role, profile.requested_role), ("volunteer", ""))

    def test_pages_render(self):
        self.client.login(username="v1", password=PASSWORD)
        self.assertEqual(self.client.get("/").status_code, 200)
        self.assertEqual(self.client.get("/certificate/").status_code, 404)


class ConcurrencyTests(Fixtures, TransactionTestCase):
    def setUp(self):
        self.setup_data()

    def test_two_users_race_for_last_seat(self):
        shift = self.shift(capacity=1)
        barrier = threading.Barrier(2)
        errors = []

        def go(user):
            try:
                barrier.wait()
                services.sign_up(user, shift.pk)
            except Exception as error:  # reported by the assert below
                errors.append(repr(error))
            finally:
                connection.close()

        threads = [threading.Thread(target=go, args=(u,)) for u in (self.v1, self.v2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(errors, [])
        self.assertEqual(sorted(Signup.objects.values_list("status", flat=True)),
                         ["approved", "waitlisted"])
