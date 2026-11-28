from django.contrib import admin

from . import models

# Roster changes must go through the app (rules + audit), so most are read-only here.


class ReadOnly(admin.ModelAdmin):
    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.register(models.Zone)
for model in (models.Profile, models.Event, models.Shift, models.Signup, models.Attendance,
              models.Announcement, models.Notification, models.AuditLog):
    admin.site.register(model, ReadOnly)
