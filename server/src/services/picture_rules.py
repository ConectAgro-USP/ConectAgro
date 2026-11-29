from hashlib import sha256

from src.services.exceptions import PictureTooLargeError, UnsupportedPictureTypeError

MAX_PICTURE_BYTES = 1024 * 1024
PICTURE_VERSION_LENGTH = 12


def picture_type(data: bytes) -> str | None:
    # o tipo vem dos bytes iniciais, e não do que o navegador declarou
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def check_picture(data: bytes, declared_type: str | None) -> str:
    if len(data) > MAX_PICTURE_BYTES:
        raise PictureTooLargeError
    detected = picture_type(data)
    if detected is None or detected != declared_type:
        raise UnsupportedPictureTypeError
    return detected


def etag_of(data: bytes) -> str:
    return sha256(data).hexdigest()


def versioned_url(path: str, etag: str) -> str:
    # a versão muda com a foto, e o navegador não mostra a antiga do cache
    return f"{path}?v={etag[:PICTURE_VERSION_LENGTH]}"
