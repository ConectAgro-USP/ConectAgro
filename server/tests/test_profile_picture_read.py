from uuid import uuid4

from fastapi import status
from fastapi.testclient import TestClient
from sqlmodel import Session

from src.models.user import User
from tests.pictures import JPEG, PNG, upload_profile_picture


def test_picture_is_public_and_cached(client: TestClient, ana: User):
    picture_url = upload_profile_picture(client, JPEG, "image/jpeg").json()["picture_url"]
    client.cookies.clear()

    response = client.get(picture_url)

    assert response.status_code == status.HTTP_200_OK
    assert response.content == JPEG
    assert response.headers["content-type"] == "image/jpeg"
    assert response.headers["cache-control"] == "public, max-age=86400"
    assert response.headers["x-content-type-options"] == "nosniff"
    etag = response.headers["etag"]
    assert etag.startswith('"')
    assert etag.endswith('"')
    assert picture_url.endswith(f"?v={etag[1:13]}")


def test_picture_answers_304_for_same_etag(client: TestClient, ana: User):
    picture_url = upload_profile_picture(client).json()["picture_url"]
    client.cookies.clear()
    etag = client.get(picture_url).headers["etag"]

    same = client.get(picture_url, headers={"If-None-Match": etag})
    weak_in_list = client.get(picture_url, headers={"If-None-Match": f'"outra", W/{etag}'})
    other = client.get(picture_url, headers={"If-None-Match": '"outra"'})

    assert same.status_code == status.HTTP_304_NOT_MODIFIED
    assert same.content == b""
    assert same.headers["etag"] == etag
    assert same.headers["cache-control"] == "public, max-age=86400"
    assert weak_in_list.status_code == status.HTTP_304_NOT_MODIFIED
    assert other.status_code == status.HTTP_200_OK
    assert other.content == PNG


def test_new_picture_changes_the_etag(client: TestClient, ana: User):
    first_url = upload_profile_picture(client).json()["picture_url"]
    old_etag = client.get(first_url).headers["etag"]
    new_url = upload_profile_picture(client, JPEG, "image/jpeg").json()["picture_url"]

    response = client.get(new_url, headers={"If-None-Match": old_etag})

    assert response.status_code == status.HTTP_200_OK
    assert response.content == JPEG


def test_removed_picture_answers_404(client: TestClient, ana: User):
    picture_url = upload_profile_picture(client).json()["picture_url"]
    client.delete("/api/profiles/me/picture")

    response = client.get(picture_url)

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response.json()["detail"] == "Foto não encontrada"


def test_unknown_picture_answers_404(client: TestClient):
    response = client.get(f"/api/profiles/pictures/{uuid4()}")

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response.json()["detail"] == "Foto não encontrada"


def test_picture_replaced_by_another_link_answers_404(
    client: TestClient, session: Session, ana: User
):
    picture_url = upload_profile_picture(client).json()["picture_url"]
    ana.picture_url = "https://lh3.googleusercontent.com/a/ana"
    session.commit()

    assert client.get(picture_url).status_code == status.HTTP_404_NOT_FOUND


def test_replaced_picture_moves_to_a_new_address(client: TestClient, ana: User):
    first_url = upload_profile_picture(client).json()["picture_url"]
    second_url = upload_profile_picture(client, JPEG, "image/jpeg").json()["picture_url"]
    client.cookies.clear()

    assert client.get(first_url).status_code == status.HTTP_404_NOT_FOUND
    assert client.get(second_url).status_code == status.HTTP_200_OK
