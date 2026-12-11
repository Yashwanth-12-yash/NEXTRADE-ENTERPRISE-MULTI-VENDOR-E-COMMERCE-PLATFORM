from apps.analytics.models import AuditLog


def get_client_ip(request):
    """Extract client IP safely from request headers."""
    if not request:
        return None
    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded_for:
        return x_forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_audit(request, actor, action, resource_type, resource_id="", details=None):
    """Persist a structured security/admin audit record."""
    AuditLog.objects.create(
        actor=actor if (actor and getattr(actor, "is_authenticated", False)) else None,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else "",
        details=details or {},
        ip_address=get_client_ip(request),
    )
