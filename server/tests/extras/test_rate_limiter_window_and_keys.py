# X3, o limitador nunca liberava, ou guardava chaves para sempre
import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from sqlmodel import Session

from src.api import rate_limits
from src.core.rate_limiter import RateLimiter
from tests.support.seed import add_farmer, add_product, add_user, login

MINUTE = 60
HOUR = 60 * MINUTE
PNG = b"\x89PNG\r\n\x1a\n" + bytes(56)


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def read(self) -> float:
        return self.now


@pytest.fixture
def api_clock(monkeypatch: pytest.MonkeyPatch) -> FakeClock:
    clock = FakeClock()
    for limiter in rate_limits.ALL_LIMITERS:
        monkeypatch.setattr(limiter, "clock", clock.read)
    return clock


def make_request(
    headers: dict[str, str], connection: tuple[str, int] | None = ("10.0.0.2", 443)
) -> Request:
    raw_headers = [(name.encode(), value.encode()) for name, value in headers.items()]
    return Request({"type": "http", "headers": raw_headers, "client": connection})


def sign_up(client: TestClient, email: str) -> dict[str, str]:
    account = {"email": email, "password": "SenhaCerta1"}
    response = client.post("/api/auth/register", json={"name": "Ana Souza", **account})
    assert response.status_code == 201, response.text
    return account


def log_in(client: TestClient, email: str, password: str, address: str) -> int:
    body = {"email": email, "password": password}
    headers = {"X-Forwarded-For": address}
    return client.post("/api/auth/login", json=body, headers=headers).status_code


def test_the_window_ends_on_time():
    clock = FakeClock()
    limiter = RateLimiter(max_attempts=1, window_seconds=60, clock=clock.read)
    limiter.count_attempt("ana")

    clock.now += 59
    blocked_at_the_end = limiter.is_blocked("ana")
    clock.now += 1

    assert blocked_at_the_end
    assert not limiter.is_blocked("ana")


def test_a_new_window_forgets_every_key():
    clock = FakeClock()
    limiter = RateLimiter(max_attempts=5, window_seconds=60, clock=clock.read)
    limiter.count_attempt("antigo")
    clock.now += 60

    limiter.count_attempt("novo")

    assert limiter._attempts == {"novo": 1}


def test_undo_of_the_last_attempt_forgets_the_key():
    limiter = RateLimiter(max_attempts=3, window_seconds=60, clock=FakeClock().read)
    limiter.count_attempt("ana")

    limiter.undo_attempt("ana")

    assert limiter._attempts == {}


@pytest.mark.parametrize("forwarded_for", ["::1%" + "a" * 8000], ids=["enorme"])
def test_ip_key_keeps_only_real_ips(forwarded_for: str):
    request = make_request({"x-forwarded-for": forwarded_for, "cf-connecting-ip": "203.0.113.5"})
    alone = make_request({"x-forwarded-for": forwarded_for})

    assert rate_limits.get_ip_key(request) == "|203.0.113.5"
    # sem endereço válido nos cabeçalhos, vale o da conexão
    assert rate_limits.get_ip_key(alone) == "10.0.0.2"


def test_login_limits_last_fifteen_minutes(client: TestClient, api_clock: FakeClock):
    bruno, carla = sign_up(client, "bruno@example.com"), sign_up(client, "carla@example.com")
    # limites de 5 por e-mail e endereço, 50 por e-mail e 30 por endereço
    tries = [(bruno["email"], "203.0.113.1")] * 5
    tries += [(carla["email"], f"198.51.100.{n}") for n in range(1, 11) for _ in range(5)]
    tries += [(f"ninguem.{n}@example.com", "192.0.2.30") for n in range(6) for _ in range(5)]
    failures = [log_in(client, email, "SenhaErrada", address) for email, address in tries]

    def right_passwords() -> list[int]:
        return [
            log_in(client, **bruno, address="203.0.113.1"),
            log_in(client, **carla, address="198.51.100.11"),
            log_in(client, **bruno, address="192.0.2.30"),
        ]

    assert failures == [401] * 85
    api_clock.now += 15 * MINUTE - 1
    assert right_passwords() == [429, 429, 429]
    api_clock.now += 1
    assert right_passwords() == [200, 200, 200]


def test_profile_and_picture_limits_last_one_hour(
    client: TestClient, session: Session, api_clock: FakeClock
):
    address = {"X-Forwarded-For": "192.0.2.77"}
    upload = {"content": PNG, "headers": {**address, "Content-Type": "image/png"}}
    farms = []
    for n in range(11):
        user = add_user(session, f"sitio.{n}@example.com")
        product = add_product(session, add_farmer(session, user))
        farms.append((user, f"/api/products/{product.public_id}/picture"))

    def change_the_name() -> int:
        return client.patch("/api/profiles/me", json={"name": "Ana"}, headers=address).status_code

    # 20 pedidos de perfil e 30 fotos por conta, 200 e 300 por endereço
    changes, uploads = [], []
    for user, picture in farms[:10]:
        login(client, user)
        changes += [change_the_name() for _ in range(20)]
        uploads += [client.post(picture, **upload).status_code for _ in range(31)]
    user, picture = farms[10]
    login(client, user)

    def eleventh_account() -> list[int]:
        return [change_the_name(), client.post(picture, **upload).status_code]

    assert changes == [200] * 200
    assert uploads == ([200] * 30 + [429]) * 10
    api_clock.now += HOUR - 1
    assert eleventh_account() == [429, 429]
    api_clock.now += 1
    assert eleventh_account() == [200, 200]
