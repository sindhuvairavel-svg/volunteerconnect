from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "VolunteerConnect Control Room"
admin.site.site_title = "VolunteerConnect Admin"
admin.site.index_title = "Manage volunteers, events and shifts"

urlpatterns = [
    path("control-room/", admin.site.urls),
    path("", include("roster.urls")),
]
