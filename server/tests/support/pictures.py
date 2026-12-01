from tests.support.actors import Actor

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
JPEG_SIGNATURE = b"\xff\xd8\xff"
WEBP_SIGNATURE = b"RIFF\0\0\0\0WEBP"
ONE_MIB = 1_048_576
NOT_DECLARED = [
    (PNG_SIGNATURE, "image/jpeg"),
    (JPEG_SIGNATURE, "image/png"),
    # uma letra abaixo e uma acima de RIFF e de WEBP
    (b"RIFE\0\0\0\0WEBP", "image/webp"),
    (b"RIFG\0\0\0\0WEBP", "image/webp"),
    (b"RIFF\0\0\0\0WEBO", "image/webp"),
    (b"RIFF\0\0\0\0WEBQ", "image/webp"),
]


def image(signature: bytes, size: int = 64) -> bytes:
    return signature + bytes(size - len(signature))


def send(actor: Actor, product: dict, data: bytes, content_type: str):
    return actor.post(
        f"/api/products/{product['public_id']}/picture",
        content=data,
        headers={"Content-Type": content_type},
    )


def download(actor: Actor, product: dict, **headers):
    return actor.get(f"/api/products/{product['public_id']}/picture", headers=headers)


def send_own(actor: Actor, data: bytes, content_type: str):
    return actor.post(
        "/api/profiles/me/picture", content=data, headers={"Content-Type": content_type}
    )
