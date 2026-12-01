import pytest

from src.models.product_picture import ProductPicture
from src.models.user_picture import UserPicture
from tests.support.pictures import (
    JPEG_SIGNATURE,
    NOT_DECLARED,
    ONE_MIB,
    PNG_SIGNATURE,
    WEBP_SIGNATURE,
    download,
    image,
    send,
    send_own,
)
from tests.support.shop import count_rows

TOO_LARGE = "A foto deve ter no máximo 1 MB"
NOT_FOUND = "Foto não encontrada"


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
    own = send_own(fabio, data, "image/png")

    assert (response.status_code, own.status_code) == (200, 200)
    served = download(fabio, product)
    assert served.status_code == 200
    assert served.content == data
    assert served.headers["X-Content-Type-Options"] == "nosniff"
    story.etag = served.headers["ETag"]
    # a versão são os 12 primeiros caracteres do ETag, que vem entre aspas
    path = f"/api/products/{product['public_id']}/picture"
    assert response.json()["picture_url"] == f"{path}?v={story.etag[1:13]}"
    # a foto do perfil segue as mesmas regras, num endereço aberto ao visitante
    story.face = own.json()["picture_url"]
    face = world.visitor().get(story.face)
    assert (face.status_code, face.content) == (200, data)
    assert face.headers["X-Content-Type-Options"] == "nosniff"
    story.face_etag = face.headers["ETag"]
    assert story.face.endswith(f"?v={story.face_etag[1:13]}")
    assert count_rows(world, ProductPicture, UserPicture) == [1, 1]


def test_cached_picture_is_not_sent_again(world, fabio, product, story):
    response = download(fabio, product, **{"If-None-Match": story.etag})
    face = world.visitor().get(story.face, headers={"If-None-Match": story.face_etag})

    assert (response.status_code, face.status_code) == (304, 304)
    assert (response.content, face.content) == (b"", b"")


@pytest.mark.parametrize(
    ("size", "status_code"),
    [(ONE_MIB, 200), (ONE_MIB + 1, 413)],
    ids=["one-mebibyte", "one-byte-over"],
)
def test_picture_size_limit(fabio, product, story, size, status_code):
    data = image(PNG_SIGNATURE, size)
    response = send(fabio, product, data, "image/png")
    own = send_own(fabio, data, "image/png")

    assert (response.status_code, own.status_code) == (status_code, status_code)
    if status_code == 200:
        story.etag = download(fabio, product).headers["ETag"]
        story.face = own.json()["picture_url"]
    else:
        assert (response.json()["detail"], own.json()["detail"]) == (TOO_LARGE, TOO_LARGE)


def test_file_must_be_the_declared_image(fabio, product):
    sent = [send(fabio, product, image(data), kind) for data, kind in NOT_DECLARED]
    sent += [send_own(fabio, image(data), kind) for data, kind in NOT_DECLARED]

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
    face_before = world.visitor().get(story.face).headers["ETag"]
    face = send_own(fabio, image(JPEG_SIGNATURE), "image/jpeg")

    assert [response.status_code for response in downloads] == [404, 404]
    assert {response.json()["detail"] for response in downloads} == {NOT_FOUND}
    assert (jpeg.status_code, webp.status_code, face.status_code) == (200, 200, 200)
    assert download(fabio, product).headers["ETag"] != story.etag
    story.face = face.json()["picture_url"]
    assert world.visitor().get(story.face).headers["ETag"] != face_before
    assert count_rows(world, ProductPicture, UserPicture) == [1, 1]


def test_only_the_owner_sends_pictures(world, fabio, iris, product):
    # o Fábio tem o id menor, e a recusa vale nos dois sentidos
    pairs = [(iris, product), (fabio, world.product(iris))]
    sent = [send(actor, each, image(PNG_SIGNATURE), "image/png") for actor, each in pairs]
    # a foto do perfil vai sempre para quem envia
    iris_face = send_own(iris, image(PNG_SIGNATURE), "image/png")

    denied = (403, "Você só pode alterar seus produtos")
    assert [(r.status_code, r.json().get("detail")) for r in sent] == [denied, denied]
    assert iris_face.status_code == 200
    assert count_rows(world, UserPicture) == [2]


def test_removed_product_takes_only_its_picture(world, fabio, product, story):
    kale, arugula = (world.product(fabio, name=name) for name in ("Couve", "Rúcula"))
    sent = [send(fabio, each, image(PNG_SIGNATURE), "image/png") for each in (kale, arugula)]

    removed = fabio.delete(f"/api/products/{kale['public_id']}")
    face_gone = fabio.delete("/api/profiles/me/picture")

    assert [response.status_code for response in sent] == [200, 200]
    assert (removed.status_code, face_gone.status_code) == (204, 200)
    assert face_gone.json()["picture_url"] is None
    downloads = [download(fabio, each) for each in (product, kale, arugula)]
    downloads.append(world.visitor().get(story.face))
    assert [response.status_code for response in downloads] == [200, 404, 200, 404]
    assert {downloads[1].json()["detail"], downloads[3].json()["detail"]} == {NOT_FOUND}
    assert count_rows(world, ProductPicture, UserPicture) == [2, 1]
