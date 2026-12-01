from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response, status

from src.models.product_picture import ProductPicture
from src.models.user_picture import UserPicture
from src.services.picture_rules import MAX_PICTURE_BYTES

PICTURE_TOO_LARGE = "A foto deve ter no máximo 1 MB"
UNSUPPORTED_PICTURE_TYPE = "Envie uma foto em JPEG, PNG ou WebP"
# a foto é pública como o catálogo, e a URL muda quando ela muda
PICTURE_CACHE_CONTROL = "public, max-age=86400"


async def read_picture_body(request: Request) -> bytes:
    # recusa pelo tamanho declarado, e para de ler logo depois do limite
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > MAX_PICTURE_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, PICTURE_TOO_LARGE)
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > MAX_PICTURE_BYTES:
            raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, PICTURE_TOO_LARGE)
    return bytes(body)


PictureBody = Annotated[bytes, Depends(read_picture_body)]


def declared_media_type(content_type: str | None) -> str:
    return (content_type or "").split(";")[0].strip().lower()


def etag_matches(if_none_match: str, etag: str) -> bool:
    tags = (tag.strip().removeprefix("W/") for tag in if_none_match.split(","))
    return any(tag in ("*", etag) for tag in tags)


def picture_response(picture: ProductPicture | UserPicture, if_none_match: str | None) -> Response:
    etag = f'"{picture.etag}"'
    headers = {
        "ETag": etag,
        "Cache-Control": PICTURE_CACHE_CONTROL,
        "X-Content-Type-Options": "nosniff",
    }
    if if_none_match is not None and etag_matches(if_none_match, etag):
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    return Response(picture.data, media_type=picture.content_type, headers=headers)
