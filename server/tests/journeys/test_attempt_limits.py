import pytest

TOO_MANY_ATTEMPTS = "Muitas tentativas. Tente novamente mais tarde"
# o IPv6 mais longo tem 45 caracteres, e com 46 só existe com uma zona
LONGEST_IPV6 = "2001:0db8:0000:0000:0000:ffff:192.168.100.200"
TOO_LONG_FOR_AN_IP = "fe80:0000:0000:0000:0000:0000:0000:0001%eth0.1"


@pytest.fixture(scope="module")
def bruno(world):
    return world.account("Bruno Reis")


@pytest.fixture(scope="module")
def intruder(world):
    return world.visitor()


def test_sixth_login_after_five_failures_is_blocked(bruno, intruder):
    wrong = {"email": bruno.email, "password": "SenhaErrada"}
    right = {"email": bruno.email, "password": bruno.password}

    failures = [intruder.post("/api/auth/login", json=wrong).status_code for _ in range(5)]
    response = intruder.post("/api/auth/login", json=right)

    assert failures == [401] * 5
    assert response.status_code == 429
    assert response.json()["detail"] == TOO_MANY_ATTEMPTS


def test_another_address_still_logs_in(bruno):
    body = {"email": bruno.email, "password": bruno.password}

    def log_in_from(address: str):
        return bruno.post("/api/auth/login", json=body, headers={"X-Forwarded-For": address})

    response = log_in_from("203.0.113.10")
    longest = log_in_from(LONGEST_IPV6)
    too_long = log_in_from(TOO_LONG_FOR_AN_IP)

    assert response.status_code == 200
    assert response.headers["set-cookie"].startswith("access_token=")
    assert longest.status_code == 200
    # sem endereço válido, vale o da conexão, bloqueado em B02-01
    assert too_long.status_code == 429


def test_sign_ups_stop_at_fifty_per_address(world):
    visitor = world.visitor()
    headers = {"X-Forwarded-For": "203.0.113.20"}
    invalid = {"name": "Rafael Souza", "email": "rafael.souza@example.com", "password": "curta"}
    valid = {**invalid, "password": "SenhaDoRafael"}

    rejected = visitor.post("/api/auth/register", json=invalid, headers=headers)
    created = visitor.post("/api/auth/register", json=valid, headers=headers)
    repeated = [
        visitor.post("/api/auth/register", json=valid, headers=headers).status_code
        for _ in range(49)
    ]
    blocked = visitor.post("/api/auth/register", json=valid, headers=headers)
    # pelo Vercel, o visitante vem antes dos proxies
    behind_a_proxy = visitor.post(
        "/api/auth/register", json=valid, headers={"X-Forwarded-For": "203.0.113.20, 10.0.0.1"}
    )

    assert rejected.status_code == 422
    assert created.status_code == 201
    assert repeated == [400] * 49
    assert blocked.status_code == 429
    assert blocked.json()["detail"] == TOO_MANY_ATTEMPTS
    assert behind_a_proxy.status_code == 429


def test_profile_changes_stop_at_twenty_per_hour(bruno):
    changes = [
        bruno.patch("/api/profiles/me", json={"name": f"Bruno Reis {i}"}).status_code
        for i in range(20)
    ]

    response = bruno.patch("/api/profiles/me", json={"name": "Bruno Reis 21"})

    assert changes == [200] * 20
    assert response.status_code == 429
    assert response.json()["detail"] == TOO_MANY_ATTEMPTS
    assert bruno.profile()["profile_type"] is None
