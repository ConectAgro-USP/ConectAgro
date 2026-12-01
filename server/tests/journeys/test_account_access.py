import pytest
from sqlmodel import select

from src.models.user import User

EMAIL = "Ana.Lima@Example.com"
PASSWORD = "SenhaDaAna"
LOGIN = {"email": EMAIL.upper(), "password": PASSWORD}


@pytest.fixture(scope="module")
def phone(world):
    return world.visitor()


@pytest.fixture(scope="module")
def notebook(world):
    return world.visitor()


def test_sign_up_creates_the_account(world, phone):
    body = {"name": "Ana Lima", "email": EMAIL, "password": PASSWORD}

    response = phone.post("/api/auth/register", json=body)

    assert response.status_code == 201
    assert response.json() == {"message": "Conta criada com sucesso"}
    assert "set-cookie" not in response.headers
    with world.session() as db:
        user = db.exec(select(User)).one()
        assert user.email == "ana.lima@example.com"
        assert user.hashed_password.startswith("$argon2id$")


@pytest.mark.parametrize(
    ("length", "status_code", "message"),
    [
        (7, 422, "Informe ao menos 8 caracteres"),
        (8, 201, None),
        (128, 201, None),
        (129, 422, "Informe no máximo 128 caracteres"),
    ],
    ids=["7-characters", "8-characters", "128-characters", "129-characters"],
)
def test_sign_up_password_length_limits(phone, length, status_code, message):
    body = {"name": "Ana Lima", "email": f"ana.{length}@example.com", "password": "x" * length}

    response = phone.post("/api/auth/register", json=body)

    assert response.status_code == status_code
    if message is not None:
        assert response.json()["detail"][0]["msg"] == message


def test_sign_up_refuses_a_registered_email(phone):
    body = {"name": "Ana Lima", "email": EMAIL.upper(), "password": PASSWORD}

    response = phone.post("/api/auth/register", json=body)

    assert response.status_code == 400
    assert response.json()["detail"] == "E-mail já cadastrado"


def test_login_refuses_a_wrong_password(phone):
    body = {"email": EMAIL, "password": "SenhaErrada"}

    response = phone.post("/api/auth/login", json=body)

    assert response.status_code == 401
    assert response.json()["detail"] == "E-mail ou senha incorretos"
    assert "set-cookie" not in response.headers


def test_login_opens_the_session(phone):
    response = phone.post("/api/auth/login", json=LOGIN)

    assert response.status_code == 200
    cookie = response.headers["set-cookie"]
    assert cookie.startswith("access_token=")
    assert "HttpOnly" in cookie
    assert phone.profile()["profile_type"] is None


def test_me_hides_internal_fields(phone):
    response = phone.get("/api/auth/me")

    assert response.status_code == 200
    expected = {"email", "name", "picture_url", "cellphone", "homephone", "created_at"}
    assert set(response.json()) == expected


def test_logout_ends_every_session(world, phone, notebook):
    assert notebook.post("/api/auth/login", json=LOGIN).status_code == 200
    assert notebook.get("/api/auth/me").status_code == 200

    assert phone.post("/api/auth/logout").status_code == 200

    response = notebook.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json()["detail"] == "Sessão inválida ou expirada"
    with world.session() as db:
        user = db.exec(select(User).where(User.email == EMAIL.lower())).one()
        assert user.session_version == 1
