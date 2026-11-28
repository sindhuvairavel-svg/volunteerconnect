from django.contrib.auth import views as auth
from django.urls import path

from . import views

urlpatterns = [
    path("", views.dashboard, name="dashboard"),
    path("login/", auth.LoginView.as_view(template_name="login.html"), name="login"),
    path("logout/", auth.LogoutView.as_view(), name="logout"),
    path("register/", views.register, name="register"),
    path("api/state/", views.api_state, name="api_state"),
    path("api/<str:name>/", views.api_action, name="api_action"),
    path("qr/<uuid:token>.svg", views.qr_image, name="qr"),
    path("checkin/", views.checkin_code, name="checkin_code"),
    path("checkin/<uuid:token>/", views.checkin, name="checkin"),
    path("certificate/", views.certificate, name="certificate"),
]
