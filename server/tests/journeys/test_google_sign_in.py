import pytest
from sqlmodel import select

from src.models.user import User
from tests.support.shop import count_rows

HOME = "http://localhost:5173"
REFUSED = f"{HOME}/login?error=google"


@pytest.fixture(scope="module")
def heitor(world):
    return world.account("Heitor Gomes", email_address="heitor@gmail.com")


@pytest.fixture(scope="module")
def ingrid(world):
    return world.account("Ingrid Melo")


def test_first_google_visit_creates_the_account(world):
    userinfo = {
        "email": "GABI@example.com",
        "email_verified": True,
        "name": "Gabi Alves",
        "picture": "https://example.com/gabi.png",
    }

    gabi, response = world.google_account(userinfo)

    assert response.status_code == 307
    assert response.headers["location"] == HOME
    assert response.headers["set-cookie"].startswith("access_token=")
    assert gabi.get("/api/auth/me").json()["email"] == "gabi@example.com"
    with world.session() as db:
        user = db.exec(select(User).where(User.email == "gabi@example.com")).one()
        assert user.name == "Gabi Alves"
        assert user.picture_url == "https://example.com/gabi.png"
        assert user.hashed_password is None


@pytest.mark.parametrize(
    "userinfo",
    [
        {"email": "lia.rocha@example.com", "email_verified": False, "name": "Lia Rocha"},
        {"email_verified": True, "name": "Sem E-mail"},
    ],
    ids=["unverified-email", "missing-email"],
)
def test_google_answer_without_a_usable_email_is_refused(world, userinfo):
    accounts = count_rows(world, User)

    visitor, response = world.google_account(userinfo)

    assert response.status_code == 307
    assert response.headers["location"] == REFUSED
    assert "set-cookie" not in response.headers
    assert visitor.get("/api/auth/me").status_code == 401
    assert count_rows(world, User) == accounts


def test_gmail_account_takes_over_the_password_account(world, heitor):
    userinfo = {"email": heitor.email, "email_verified": True, "name": "Heitor Gomes"}

    on_google, response = world.google_account(userinfo)

    assert response.status_code == 307
    assert response.headers["location"] == HOME
    assert on_google.get("/api/auth/me").json()["email"] == "heitor@gmail.com"
    by_password = heitor.post(
        "/api/auth/login", json={"email": heitor.email, "password": heitor.password}
    )
    assert by_password.status_code == 401
    assert by_password.json()["detail"] == "E-mail ou senha incorretos"
    old_session = heitor.get("/api/auth/me")
    assert old_session.status_code == 401
    assert old_session.json()["detail"] == "Sessão inválida ou expirada"
    with world.session() as db:
        user = db.exec(select(User).where(User.email == "heitor@gmail.com")).one()
        assert user.session_version == 1


def test_other_domain_keeps_the_password_account(world, ingrid):
    userinfo = {"email": ingrid.email, "email_verified": True, "name": "Ingrid Melo"}

    on_google, response = world.google_account(userinfo)

    assert response.status_code == 307
    assert response.headers["location"] == REFUSED
    assert "set-cookie" not in response.headers
    assert on_google.get("/api/auth/me").status_code == 401
    by_password = ingrid.post(
        "/api/auth/login", json={"email": ingrid.email, "password": ingrid.password}
    )
    assert by_password.status_code == 200


def test_google_account_without_name_still_enters(world):
    userinfo = {"email": "jorge.dias@example.com", "email_verified": True, "name": None}

    jorge, response = world.google_account(userinfo)

    assert response.status_code == 307
    assert response.headers["location"] == HOME
    assert response.headers["set-cookie"].startswith("access_token=")
    assert jorge.get("/api/auth/me").json()["name"] == "jorge.dias@example.com"
