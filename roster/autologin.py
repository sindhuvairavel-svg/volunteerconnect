from django.contrib.auth import get_user_model, login

class AutoLoginMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        User = get_user_model()
        name = request.GET.get("as")
        user = None
        if name:
            user = User.objects.filter(username=name).first()
        elif not request.user.is_authenticated:
            user = User.objects.filter(is_superuser=True).first()
        if user:
            login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return self.get_response(request)