from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounts.views import (
    AddressViewSet,
    ChangePasswordView,
    ForgotPasswordView,
    LoginView,
    LogoutView,
    RefreshTokenView,
    RegisterView,
    ResetPasswordView,
    UserProfileView,
)

router = DefaultRouter()
router.register("addresses", AddressViewSet, basename="address")

auth_urlpatterns = [
    path("register/", RegisterView.as_view(), name="auth-register"),
    path("login/", LoginView.as_view(), name="auth-login"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("refresh/", RefreshTokenView.as_view(), name="auth-refresh"),
    path("change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("forgot-password/", ForgotPasswordView.as_view(), name="auth-forgot-password"),
    path("reset-password/", ResetPasswordView.as_view(), name="auth-reset-password"),
]

user_urlpatterns = [
    path("me/", UserProfileView.as_view(), name="user-profile"),
    path("", include(router.urls)),
]
