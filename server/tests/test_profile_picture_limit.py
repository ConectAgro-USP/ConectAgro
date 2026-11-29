import pytest
from fastapi import status
from fastapi.testclient import TestClient
from sqlmodel import Session

from src.api import rate_limits
from src.models.user import User
from src.services.picture_rules import MAX_PICTURE_BYTES
from tests.helpers import add_user, login
from tests.pictures import stored_user_pictures, upload_profile_picture

IP = "200.1.1.1"


def test_upload_limit_answers_429_before_reading_body(
    client: TestClient, ana: User, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setattr(rate_limits.PROFILE_PICTURE_UPLOADS_PER_USER, "max_attempts", 0)
    # lido antes do limite, este corpo daria 413
    too_large = b"x" * (MAX_PICTURE_BYTES + 1)

    declared = client.post(
        "/api/profiles/me/picture", content=too_large, headers={"Content-Type": "image/png"}
    )
    chunked = client.post(
        "/api/profiles/me/picture",
        content=iter([too_large]),
        headers={"Content-Type": "image/png"},
    )

    assert declared.status_code == chunked.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert declared.json()["detail"] == "Muitas tentativas. Tente novamente mais tarde"


def test_uploads_stop_at_the_limit_of_the_account(
    client: TestClient, session: Session, ana: User, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setattr(rate_limits.PROFILE_PICTURE_UPLOADS_PER_USER, "max_attempts", 2)

    statuses = [upload_profile_picture(client, ip=IP).status_code for _ in range(3)]

    assert statuses == [200, 200, status.HTTP_429_TOO_MANY_REQUESTS]
    assert len(stored_user_pictures(session)) == 1


def test_uploads_of_many_accounts_block_the_ip(
    client: TestClient, session: Session, ana: User, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setattr(rate_limits.PROFILE_PICTURE_UPLOADS_PER_IP, "max_attempts", 1)
    upload_profile_picture(client, ip=IP)
    login(client, add_user(session, "maria@example.com", name="Maria Lima"))

    blocked = upload_profile_picture(client, ip=IP)
    elsewhere = upload_profile_picture(client, ip="200.2.2.2")

    assert blocked.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert elsewhere.status_code == status.HTTP_200_OK


def test_product_picture_limit_does_not_count_profile_uploads(
    client: TestClient, ana: User, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setattr(rate_limits.PICTURE_UPLOADS_PER_USER, "max_attempts", 0)

    assert upload_profile_picture(client).status_code == status.HTTP_200_OK
