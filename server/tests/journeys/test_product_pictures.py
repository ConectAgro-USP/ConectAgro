import pytest

from src.models.product_picture import ProductPicture
from tests.support.shop import count_rows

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


def send(actor, product: dict, data: bytes, content_type: str):
    return actor.post(
        f"/api/products/{product['public_id']}/picture",
        content=data,
        headers={"Content-Type": content_type},
    )


def download(actor, product: dict, **headers):
    return actor.get(f"/api/products/{product['public_id']}/picture", headers=headers)


@pytest.fixture(scope="module")
def fabio(world):
    return world.farmer("Fábio Souza")


@pytest.fixture(scope="module")
def iris(world):
    return world.farmer("Íris Campos")


@pytest.fixture(scope="module")
def product(world, fabio):
    return world.product(fabio)


def test_picture_is_stored_and_served(world, fabio, product, story):
    data = image(PNG_SIGNATURE)

    response = send(fabio, product, data, "image/png")

    assert response.status_code == 200
    served = download(fabio, product)
    assert served.status_code == 200
    assert served.content == data
    assert served.headers["X-Content-Type-Options"] == "nosniff"
    story.etag = served.headers["ETag"]
    # a versão são os 12 primeiros caracteres do ETag, que vem entre aspas
    path = f"/api/products/{product['public_id']}/picture"
    assert response.json()["picture_url"] == f"{path}?v={story.etag[1:13]}"
    assert count_rows(world, ProductPicture) == [1]


def test_cached_picture_is_not_sent_again(fabio, product, story):
    response = download(fabio, product, **{"If-None-Match": story.etag})

    assert response.status_code == 304
    assert response.content == b""


@pytest.mark.parametrize(
    ("size", "status_code"),
    [(ONE_MIB, 200), (ONE_MIB + 1, 413)],
    ids=["one-mebibyte", "one-byte-over"],
)
def test_picture_size_limit(fabio, product, story, size, status_code):
    response = send(fabio, product, image(PNG_SIGNATURE, size), "image/png")

    assert response.status_code == status_code
    if status_code == 200:
        story.etag = download(fabio, product).headers["ETag"]
    else:
        assert response.json()["detail"] == "A foto deve ter no máximo 1 MB"


def test_file_must_be_the_declared_image(fabio, product):
    sent = [send(fabio, product, image(data), kind) for data, kind in NOT_DECLARED]

    refused = (415, "Envie uma foto em JPEG, PNG ou WebP")
    assert [(r.status_code, r.json().get("detail")) for r in sent] == [refused] * len(sent)


def test_new_picture_replaces_the_old_one(world, fabio, product, story):
    path = f"/api/products/{product['public_id']}"
    downloads = []
    # o link colado e o nulo deixam de servir a foto guardada
    for link in ("https://example.com/alface.jpg", None):
        changed = fabio.patch(path, json={"picture_url": link})
        assert changed.status_code == 200, changed.text
        downloads.append(download(fabio, product))
    jpeg = send(fabio, product, image(JPEG_SIGNATURE), "image/jpeg")
    webp = send(fabio, product, image(WEBP_SIGNATURE), "image/webp")

    assert [response.status_code for response in downloads] == [404, 404]
    assert {response.json()["detail"] for response in downloads} == {"Foto não encontrada"}
    assert (jpeg.status_code, webp.status_code) == (200, 200)
    assert download(fabio, product).headers["ETag"] != story.etag
    assert count_rows(world, ProductPicture) == [1]


def test_only_the_owner_sends_pictures(world, fabio, iris, product):
    # o Fábio tem o id menor, e a recusa vale nos dois sentidos
    pairs = [(iris, product), (fabio, world.product(iris))]
    sent = [send(actor, each, image(PNG_SIGNATURE), "image/png") for actor, each in pairs]

    denied = (403, "Você só pode alterar seus produtos")
    assert [(r.status_code, r.json().get("detail")) for r in sent] == [denied, denied]


def test_removed_product_takes_only_its_picture(world, fabio, product):
    kale, arugula = (world.product(fabio, name=name) for name in ("Couve", "Rúcula"))
    sent = [send(fabio, each, image(PNG_SIGNATURE), "image/png") for each in (kale, arugula)]

    removed = fabio.delete(f"/api/products/{kale['public_id']}")

    assert [response.status_code for response in sent] == [200, 200]
    assert removed.status_code == 204
    downloads = [download(fabio, each) for each in (product, kale, arugula)]
    assert [response.status_code for response in downloads] == [200, 404, 200]
    assert downloads[1].json()["detail"] == "Foto não encontrada"
    assert count_rows(world, ProductPicture) == [2]
