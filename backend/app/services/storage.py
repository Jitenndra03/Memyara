import os
import struct
import uuid
from dataclasses import dataclass
from pathlib import Path

from app.core.config import get_settings
from app.core.errors import AppError

ALLOWED_IMAGE_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
}


@dataclass(frozen=True)
class StoredObject:
    object_key: str
    content_type: str
    byte_size: int
    width: int | None
    height: int | None


def detect_image_type_and_size(data: bytes) -> tuple[str, int | None, int | None]:
    """Validate raster image bytes via magic header (rejects SVG, HTML, executables)."""
    if len(data) < 12:
        raise AppError("unsupported_media", "Uploaded file is not a supported image.", 422)

    lower_head = data[:256].lstrip().lower()
    if lower_head.startswith((b"<svg", b"<?xml", b"<!doctype html", b"<html")):
        raise AppError("unsupported_media", "SVG and HTML uploads are not permitted.", 422)

    # PNG
    if data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        width, height = struct.unpack(">II", data[16:24])
        return "image/png", width, height

    # JPEG
    if data[:3] == b"\xff\xd8\xff":
        width, height = _parse_jpeg_size(data)
        return "image/jpeg", width, height

    # WebP
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        width, height = _parse_webp_size(data)
        return "image/webp", width, height

    raise AppError(
        "unsupported_media",
        "Only valid JPEG, PNG, and WebP raster images are supported.",
        422,
    )


def _parse_jpeg_size(data: bytes) -> tuple[int | None, int | None]:
    idx = 2
    length = len(data)
    while idx < length - 9:
        if data[idx] != 0xFF:
            idx += 1
            continue
        marker = data[idx + 1]
        if marker in (0xD8, 0xD9, 0x01) or 0xD0 <= marker <= 0xD7:
            idx += 2
            continue
        if marker == 0xFF:
            idx += 1
            continue
        if idx + 4 > length:
            break
        segment_len = struct.unpack(">H", data[idx + 2 : idx + 4])[0]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            if idx + 9 <= length:
                height, width = struct.unpack(">HH", data[idx + 5 : idx + 9])
                return width, height
            break
        if segment_len < 2:
            break
        idx += 2 + segment_len
    return None, None


def _parse_webp_size(data: bytes) -> tuple[int | None, int | None]:
    if len(data) < 30:
        return None, None
    chunk = data[12:16]
    if chunk == b"VP8X" and len(data) >= 30:
        width = 1 + int.from_bytes(data[24:27], "little")
        height = 1 + int.from_bytes(data[27:30], "little")
        return width, height
    if chunk == b"VP8 " and len(data) >= 30:
        width, height = struct.unpack("<HH", data[26:30])
        return width & 0x3FFF, height & 0x3FFF
    if chunk == b"VP8L" and len(data) >= 25:
        bits = int.from_bytes(data[21:25], "little")
        width = (bits & 0x3FFF) + 1
        height = ((bits >> 14) & 0x3FFF) + 1
        return width, height
    return None, None


class LocalStorageAdapter:
    def __init__(self, base_dir: str | None = None) -> None:
        settings = get_settings()
        self.base_dir = Path(base_dir or settings.upload_directory).resolve()

    def _safe_path(self, object_key: str) -> Path:
        if not object_key or ".." in object_key or object_key.startswith(("/", "\\")):
            raise AppError("invalid_object_key", "Invalid media key.", 400)
        resolved = (self.base_dir / object_key).resolve()
        if not resolved.is_relative_to(self.base_dir):
            raise AppError("invalid_object_key", "Invalid media key.", 400)
        return resolved

    def save_image(self, data: bytes, max_bytes: int | None = None) -> StoredObject:
        limit = max_bytes if max_bytes is not None else get_settings().max_upload_bytes
        if not data:
            raise AppError("empty_upload", "Uploaded file is empty.", 422)
        if len(data) > limit:
            raise AppError(
                "file_too_large",
                f"Uploaded file exceeds the {limit // (1024 * 1024)} MB limit.",
                413,
            )
        content_type, width, height = detect_image_type_and_size(data)
        ext = ALLOWED_IMAGE_TYPES[content_type]
        object_key = f"uploads/{uuid.uuid4().hex}{ext}"
        target = self._safe_path(object_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = target.with_suffix(f"{ext}.tmp")
        tmp_path.write_bytes(data)
        os.replace(tmp_path, target)
        return StoredObject(
            object_key=object_key,
            content_type=content_type,
            byte_size=len(data),
            width=width,
            height=height,
        )

    def resolve_path(self, object_key: str) -> Path:
        path = self._safe_path(object_key)
        if not path.is_file():
            raise AppError("not_found", "Media file not found.", 404)
        return path

    def delete(self, object_key: str) -> None:
        try:
            path = self._safe_path(object_key)
            if path.is_file():
                path.unlink()
        except OSError:
            pass


def media_url_for(object_key: str | None) -> str | None:
    if not object_key:
        return None
    if object_key.startswith(("http://", "https://", "/")):
        return object_key
    settings = get_settings()
    return f"{settings.api_prefix}/media/{object_key}"
