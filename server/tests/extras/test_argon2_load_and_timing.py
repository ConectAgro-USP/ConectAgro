# X5, o argon2 travava a API e a memória, e o tempo revelava os e-mails
import asyncio
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import Mock

import httpx
import pytest
from fastapi import status
from pwdlib import PasswordHash
from sqlmodel import Session

from src.core import security
from src.main import app
from src.models.user import User
from src.repository.user_repository import UserRepository
from src.services import auth_service as auth_service_module
from src.services.auth_service import AuthService
from src.services.exceptions import InvalidCredentialsError

login_payload = {"email": "cintia@gmail.com", "password": "#NHJgrej4"}


@pytest.fixture()
def users(session: Session) -> UserRepository:
    return UserRepository(session)


@pytest.fixture()
def auth_service(users: UserRepository) -> AuthService:
    return AuthService(users)


def test_argon2_operations_share_a_limit_of_four(monkeypatch: pytest.MonkeyPatch):
    running = []
    peak = []
    four_running = threading.Event()

    def slow_argon2(*args):
        running.append(args)
        peak.append(len(running))
        if len(running) >= 4:
            four_running.set()
        # espera os 4 ao mesmo tempo, que só vêm se o limite deixar
        four_running.wait(timeout=2)
        time.sleep(0.05)
        running.pop()

    for method in ("hash", "verify"):
        monkeypatch.setattr(security.password_hash, method, slow_argon2)
    with ThreadPoolExecutor(max_workers=6) as pool:
        for _ in range(3):
            pool.submit(security.get_password_hash, "senha")
            pool.submit(security.verify_password, "senha", "hash")

    assert max(peak) == 4


@pytest.mark.anyio
async def test_concurrent_logins_do_not_block_each_other(monkeypatch: pytest.MonkeyPatch):
    barrier = threading.Barrier(2, timeout=5)

    def authenticate_together(self, email, password):
        barrier.wait()  # só passa se os dois logins rodam juntos, em threads
        raise InvalidCredentialsError

    monkeypatch.setattr(AuthService, "authenticate", authenticate_together)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        responses = await asyncio.gather(
            *(client.post("/api/auth/login", json=login_payload) for _ in range(2))
        )

    assert [response.status_code for response in responses] == [status.HTTP_401_UNAUTHORIZED] * 2


def test_authenticate_keeps_password_saved_with_old_parameters(
    auth_service: AuthService, users: UserRepository
):
    # regravar a senha desfaria um vínculo Google concorrente, que a apaga
    old_hash = PasswordHash.recommended().hash("#NHJgrej4")
    users.create(User(email="cintia@gmail.com", name="Cintia", hashed_password=old_hash))

    auth_service.authenticate("cintia@gmail.com", "#NHJgrej4")

    assert users.get_by_email("cintia@gmail.com").hashed_password == old_hash


@pytest.mark.parametrize("email", ["google@gmail.com", "ninguem@gmail.com"])
def test_authenticate_runs_argon2_even_without_password(
    email: str, auth_service: AuthService, users: UserRepository, monkeypatch: pytest.MonkeyPatch
):
    users.create(User(email="google@gmail.com", name="Conta Google"))
    verify = Mock(return_value=False)
    monkeypatch.setattr("src.services.auth_service.verify_password", verify)

    with pytest.raises(InvalidCredentialsError):
        auth_service.authenticate(email, "qualquer-senha")

    verify.assert_called_once_with("qualquer-senha", auth_service_module._DUMMY_HASH)
    assert auth_service_module._DUMMY_HASH.startswith("$argon2")
