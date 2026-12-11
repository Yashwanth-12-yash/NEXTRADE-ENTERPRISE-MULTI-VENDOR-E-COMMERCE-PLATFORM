from PIL import Image
from rest_framework import serializers

ALLOWED_IMAGE_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


def validate_uploaded_image(file_obj):
    """Validate uploaded image size, extension, and file integrity."""
    if not file_obj:
        return file_obj
    if file_obj.size > MAX_IMAGE_SIZE_BYTES:
        raise serializers.ValidationError("Image size must not exceed 5 MB.")
    name = getattr(file_obj, "name", "")
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise serializers.ValidationError(
            "Unsupported image format. Allowed: jpg, jpeg, png, webp."
        )
    try:
        pos = file_obj.tell()
        img = Image.open(file_obj)
        img.verify()
        file_obj.seek(pos)
    except Exception as exc:
        raise serializers.ValidationError("Invalid or corrupted image file.") from exc
    return file_obj
