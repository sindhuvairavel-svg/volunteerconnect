import uuid

from django.conf import settings
from django.db import models
from django.db.models import F, Q

User = settings.AUTH_USER_MODEL


class Role(models.TextChoices):
    VOLUNTEER = "volunteer", "Volunteer"
    ORGANIZER = "organizer", "Organizer"
    ZONE_LEAD = "zone_lead", "Zone Lead"
    ADMIN = "admin", "Administrator"


class Zone(models.Model):
    name = models.CharField(max_length=60, unique=True)

    def __str__(self):
        return self.name


class Profile(models.Model):
    """The 'Volunteer' entity: one row per user, holding the role."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.VOLUNTEER)
    # A role the user asked for. It does nothing until an admin approves it.
    requested_role = models.CharField(max_length=20, choices=Role.choices, blank=True)
    zone = models.ForeignKey(Zone, null=True, blank=True, on_delete=models.SET_NULL)

    def __str__(self):
        return "%s (%s)" % (self.user, self.role)


class Event(models.Model):
    name = models.CharField(max_length=120)
    description = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Shift(models.Model):
    DRAFT, PUBLISHED, CANCELLED = "draft", "published", "cancelled"
    STATUS = [(DRAFT, "Draft"), (PUBLISHED, "Published"), (CANCELLED, "Cancelled")]

    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="shifts")
    zone = models.ForeignKey(Zone, on_delete=models.PROTECT, related_name="shifts")
    title = models.CharField(max_length=120)
    start = models.DateTimeField()
    end = models.DateTimeField()
    capacity = models.PositiveIntegerField()
    needs_approval = models.BooleanField(default=False)
    status = models.CharField(max_length=10, choices=STATUS, default=DRAFT)
    version = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start", "id"]
        constraints = [
            models.CheckConstraint(check=Q(end__gt=F("start")), name="shift_end_after_start"),
            models.CheckConstraint(check=Q(capacity__gte=1), name="shift_capacity_positive"),
        ]

    def __str__(self):
        return "%s - %s" % (self.event, self.title)


class Signup(models.Model):
    PENDING, APPROVED, WAITLISTED = "pending", "approved", "waitlisted"
    WITHDRAWN, REJECTED = "withdrawn", "rejected"
    STATUS = [(s, s.title()) for s in (PENDING, APPROVED, WAITLISTED, WITHDRAWN, REJECTED)]
    HOLDS_SEAT = (PENDING, APPROVED)
    ACTIVE = (PENDING, APPROVED, WAITLISTED)

    shift = models.ForeignKey(Shift, on_delete=models.PROTECT, related_name="signups")
    volunteer = models.ForeignKey(User, on_delete=models.PROTECT, related_name="signups")
    status = models.CharField(max_length=12, choices=STATUS)
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    queued_at = models.DateTimeField()  # waitlist order
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            # One row per volunteer per shift: duplicates are impossible.
            models.UniqueConstraint(fields=["shift", "volunteer"], name="one_signup_per_shift"),
        ]


class Attendance(models.Model):
    signup = models.OneToOneField(Signup, on_delete=models.PROTECT, related_name="attendance")
    present = models.BooleanField()
    method = models.CharField(max_length=10)  # "qr" or "manual"
    marked_by = models.ForeignKey(User, on_delete=models.PROTECT)
    marked_at = models.DateTimeField(auto_now=True)


class Announcement(models.Model):
    message = models.CharField(max_length=300)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    kind = models.CharField(max_length=30)
    detail = models.CharField(max_length=300, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class AuditLog(models.Model):
    actor = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=40)
    target = models.CharField(max_length=80)
    old_state = models.TextField(blank=True)
    new_state = models.TextField(blank=True)
    result = models.CharField(max_length=60)  # "accepted" or "rejected: <code>"
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class ProcessedRequest(models.Model):
    """Remembers request ids so a retry or double click runs only once."""
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    key = models.CharField(max_length=64)
    response = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "key"], name="one_request_key")]


class WriteLock(models.Model):
    """A single row. Every change updates it first, so changes run one at a time."""
    counter = models.PositiveIntegerField(default=0)
