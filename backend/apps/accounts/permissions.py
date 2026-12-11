from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Allows access only to platform administrators."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == "ADMIN" or request.user.is_superuser)
        )


class IsVendor(BasePermission):
    """Allows access to users with VENDOR role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "VENDOR"
        )


class IsApprovedVendor(BasePermission):
    """Allows access only to vendors approved by an admin."""

    message = "Your vendor account must be approved by an administrator."

    def has_permission(self, request, view):
        if not (
            request.user
            and request.user.is_authenticated
            and request.user.role == "VENDOR"
        ):
            return False
        vendor_profile = getattr(request.user, "vendor_profile", None)
        return bool(vendor_profile and vendor_profile.approval_status == "APPROVED")


class IsCustomer(BasePermission):
    """Allows access to authenticated customers (or any authenticated shopper)."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)


class IsOwnerOrAdmin(BasePermission):
    """Object-level permission ensuring resource belongs to requesting user or admin."""

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == "ADMIN" or request.user.is_superuser:
            return True
        owner = getattr(obj, "user", getattr(obj, "customer", None))
        return owner == request.user
