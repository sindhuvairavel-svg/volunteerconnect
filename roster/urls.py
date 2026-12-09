from django.contrib.auth import views as auth
from django.urls import path
from django.views.generic import RedirectView

from . import views

urlpatterns = [
    # Dashboard
    path("", views.dashboard, name="dashboard"),

    # Accounts
    path("accounts/login/", auth.LoginView.as_view(template_name="login.html"), name="login"),
    path("accounts/logout/", auth.LogoutView.as_view(), name="logout"),
    path("accounts/register/", views.register, name="register"),

    # Versioned API
    path("api/v1/state/", views.api_state, name="api_state"),
    path("api/v1/actions/<slug:name>/", views.api_action, name="api_action"),

    # Volunteer pass: QR and check-in
    path("pass/<uuid:token>/qr.svg", views.qr_image, name="qr"),
    path("checkin/", views.checkin_code, name="checkin_code"),
    path("checkin/<uuid:token>/", views.checkin, name="checkin"),

    # Certificate
    path("me/certificate/", views.certificate, name="certificate"),

    # Legacy URLs (keep old links, JS and printed QR codes working)
    path("login/", RedirectView.as_view(pattern_name="login", query_string=True, permanent=True)),
    path("register/", RedirectView.as_view(pattern_name="register", permanent=True)),
    path("certificate/", RedirectView.as_view(pattern_name="certificate", permanent=True)),
    path("qr/<uuid:token>.svg", views.qr_image),
    path("api/state/", views.api_state),
    path("api/<slug:name>/", views.api_action),

    # If your original file had more paths hidden behind the "....." you pasted,
    # add them here, above the legacy section if possible.
]
