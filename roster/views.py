from django import forms
import json
import uuid

from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User
from django.db import OperationalError, transaction
from django.http import Http404, HttpResponse, JsonResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from . import pdf, qr, services, stats
from .models import Profile, Role, Signup


class RegisterForm(UserCreationForm):
    class Meta(UserCreationForm.Meta):
        model = User


def register(request):
    form = RegisterForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        wanted = request.POST.get("requested_role", "")
        if wanted not in (Role.ORGANIZER, Role.ZONE_LEAD):
            wanted = ""
        with transaction.atomic():
            user = form.save()
            # Everyone starts as a volunteer; other roles need admin approval.
            Profile.objects.create(user=user, requested_role=wanted)
            services.audit(user, "register", "user:%s" % user.pk, None,
                           {"requested_role": wanted})
        login(request, user)
        return redirect("dashboard")
    return render(request, "register.html", {"form": form})


@ensure_csrf_cookie
@login_required
def dashboard(request):
    Profile.objects.get_or_create(user=request.user)
    return render(request, "dashboard.html")


@require_GET
def api_state(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "login"}, status=401)
    response = JsonResponse(stats.state(request.user, request.GET))
    response["Cache-Control"] = "no-store"
    return response


ACTIONS = {
    "signup": lambda u, d, k: services.sign_up(u, number(d, "shift"), k),
    "withdraw": lambda u, d, k: services.withdraw(u, number(d, "shift"), k),
    "decide": lambda u, d, k: services.decide(u, number(d, "signup"), bool(d.get("approve")), k),
    "shift_create": lambda u, d, k: services.create_shift(u, d, k),
    "shift_update": lambda u, d, k: services.update_shift(u, number(d, "shift"), d, k),
    "shift_status": lambda u, d, k: services.set_shift_status(
        u, number(d, "shift"), str(d.get("status")), k),
    "event_create": lambda u, d, k: services.create_event(u, d, k),
    "announce": lambda u, d, k: services.announce(u, d.get("message", ""), k),
    "attendance": lambda u, d, k: services.mark_attendance(
        u, number(d, "signup"), bool(d.get("present")), "manual", k),
    "set_role": lambda u, d, k: services.set_role(
        u, number(d, "profile"), str(d.get("role")), d.get("zone"), k),
}


def number(data, name):
    try:
        return int(data[name])
    except (KeyError, TypeError, ValueError):
        raise services.RuleError("invalid", 400)


@require_POST
def api_action(request, name):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "login"}, status=401)
    if name == "read_all":
        request.user.notifications.filter(is_read=False).update(is_read=True)
        return JsonResponse({"ok": True})
    if name not in ACTIONS:
        return JsonResponse({"error": "not_found"}, status=404)
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
        if not isinstance(data, dict):
            raise ValueError
    except ValueError:
        return JsonResponse({"error": "invalid"}, status=400)
    key = str(data.get("request_id", ""))[:64]
    try:
        result = ACTIONS[name](request.user, data, key)
    except services.RuleError as error:
        return JsonResponse(dict(error.extra, error=error.code), status=error.status)
    except OperationalError:
        return JsonResponse({"error": "busy"}, status=503)
    return JsonResponse({"ok": True, "result": result})


@login_required
@require_GET
def qr_image(request, token):
    signup = Signup.objects.filter(token=token, volunteer=request.user,
                                   status=Signup.APPROVED).first()
    if not signup:
        raise Http404
    url = request.build_absolute_uri(reverse("checkin", args=[signup.token]))
    return HttpResponse(qr.svg(url), content_type="image/svg+xml")


@login_required
def checkin(request, token):
    signup = Signup.objects.select_related("shift__event", "shift__zone", "volunteer").filter(
        token=token).first()
    if not signup:
        raise Http404
    if not services.can_manage_shift(request.user, signup.shift):
        return render(request, "403.html", status=403)
    message = ""
    if request.method == "POST":
        try:
            services.mark_attendance(request.user, signup.pk, True, "qr")
            message = "ok"
        except services.RuleError as error:
            message = error.code
    return render(request, "checkin.html", {"signup": signup, "message": message})


@login_required
@require_POST
def checkin_code(request):
    """Manual entry of the code printed under the QR image."""
    code = request.POST.get("code", "").strip().replace("-", "").lower()
    if len(code) != 32 or any(c not in "0123456789abcdef" for c in code):
        raise Http404
    return redirect("checkin", token=uuid.UUID(code))


@login_required
@require_GET
def certificate(request):
    done = stats.attended(request.user)
    if not done:
        return render(request, "no_certificate.html", status=404)
    hours = round(sum(stats.hours_of(a.signup.shift) for a in done), 1)
    data = pdf.certificate(request.user.get_username(), hours, len(done),
                           timezone.localdate().strftime("%d %B %Y"))
    response = HttpResponse(data, content_type="application/pdf")
    response["Content-Disposition"] = 'attachment; filename="volunteer-certificate.pdf"'
    return response
    class ProfileForm(forms.ModelForm):
    class Meta:
        model = User
        fields = ["first_name", "last_name", "email"]


def landing(request):
    return render(request, "landing.html", {"volunteers": User.objects.count()})


@login_required
def profile(request):
    prof, _ = Profile.objects.get_or_create(user=request.user)
    form = ProfileForm(request.POST or None, instance=request.user)
    saved = False
    if request.method == "POST" and form.is_valid():
        form.save()
        saved = True
    done = stats.attended(request.user)
    hours = round(sum(stats.hours_of(a.signup.shift) for a in done), 1)
    return render(request, "profile.html", {
        "form": form, "profile": prof, "saved": saved,
        "shifts_done": len(done), "hours": hours,
    })
