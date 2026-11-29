import pytest
from fastapi import status
from fastapi.testclient import TestClient
from sqlmodel import Session

from src.models.apartment import Apartment
from src.models.buyer import LinkStatus
from src.models.user import User
from src.services.picture_rules import MAX_PICTURE_BYTES
from tests.helpers import add_resident, add_user, login
from tests.pictures import JPEG, PNG, stored_user_pictures, upload_profile_picture

WEBP = b"RIFF\x00\x00\x00\x00WEBPVP8 " + b"\x00" * 32
GOOGLE_PICTURE = "https://lh3.googleusercontent.com/a/ana"


@pytest.mark.parametrize(
    "data, content_type",
    [(PNG, "image/png"), (JPEG, "image/jpeg"), (WEBP, "image/webp")],
    ids=["png", "jpeg", "webp"],
)
def test_upload_sets_versioned_picture_url(
    client: TestClient, session: Session, ana: User, data: bytes, content_type: str
):
    ana.picture_url = GOOGLE_PICTURE
    session.commit()

    response = upload_profile_picture(client, data, f"{content_type}; charset=binary")

    assert response.status_code == status.HTTP_200_OK
    [picture] = stored_user_pictures(session)
    picture_url = response.json()["picture_url"]
    assert picture_url.startswith(f"/api/profiles/pictures/{picture.public_id}?v=")
    assert picture_url.rsplit("=", 1)[1] == picture.etag[:12]
    assert (picture.user_id, picture.data, picture.content_type) == (ana.id, data, content_type)
    assert response.json()["email"] == "ana@example.com"


def test_upload_replaces_previous_picture(client: TestClient, session: Session, ana: User):
    first = upload_profile_picture(client).json()["picture_url"]
    second = upload_profile_picture(client, JPEG, "image/jpeg").json()["picture_url"]

    assert first.split("?")[0] == second.split("?")[0]
    assert first != second
    [picture] = stored_user_pictures(session)
    assert picture.data == JPEG


@pytest.mark.parametrize(
    "data, content_type",
    [
        (PNG, "image/gif"),
        (JPEG, "image/png"),
        (b"<svg xmlns='http://www.w3.org/2000/svg'/>", "image/png"),
        (b"", "image/jpeg"),
        (PNG, ""),
    ],
    ids=["gif", "tipo-trocado", "svg", "vazio", "sem-tipo"],
)
def test_upload_rejects_mismatched_type(
    client: TestClient, session: Session, ana: User, data: bytes, content_type: str
):
    ana.picture_url = GOOGLE_PICTURE
    session.commit()

    response = upload_profile_picture(client, data, content_type)

    assert response.status_code == status.HTTP_415_UNSUPPORTED_MEDIA_TYPE
    assert response.json()["detail"] == "Envie uma foto em JPEG, PNG ou WebP"
    assert stored_user_pictures(session) == []
    session.refresh(ana)
    assert ana.picture_url == GOOGLE_PICTURE


def test_upload_accepts_exactly_one_megabyte(client: TestClient, ana: User):
    data = PNG + b"\x00" * (MAX_PICTURE_BYTES - len(PNG))

    assert upload_profile_picture(client, data).status_code == status.HTTP_200_OK


def test_upload_rejects_large_body(client: TestClient, session: Session, ana: User):
    response = upload_profile_picture(client, PNG + b"\x00" * MAX_PICTURE_BYTES)

    assert response.status_code == status.HTTP_413_CONTENT_TOO_LARGE
    assert response.json()["detail"] == "A foto deve ter no máximo 1 MB"
    assert stored_user_pictures(session) == []


def test_pending_resident_can_upload(client: TestClient, session: Session, building: Apartment):
    user = add_user(session, "morador@example.com")
    add_resident(session, building, user, link_status=LinkStatus.PENDENTE)
    login(client, user)

    response = upload_profile_picture(client)

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["profile_type"] == "buyer"
    assert response.json()["picture_url"].startswith("/api/profiles/pictures/")


def test_upload_needs_a_session(client: TestClient, session: Session):
    response = upload_profile_picture(client)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert stored_user_pictures(session) == []


def test_delete_clears_picture_url(client: TestClient, session: Session, ana: User):
    upload_profile_picture(client)

    response = client.delete("/api/profiles/me/picture")

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["picture_url"] is None
    assert stored_user_pictures(session) == []
    session.refresh(ana)
    assert ana.picture_url is None


def test_delete_clears_a_link_without_stored_picture(
    client: TestClient, session: Session, ana: User
):
    ana.picture_url = GOOGLE_PICTURE
    session.commit()

    response = client.delete("/api/profiles/me/picture")

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["picture_url"] is None
