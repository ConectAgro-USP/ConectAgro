import json
from datetime import timedelta

import pytest

from src.models.product import Product
from src.models.user import User
from tests.support.clock import today
from tests.support.data import email
from tests.support.shop import count_rows

JSON = {"Content-Type": "application/json"}


def product_fields(**changes) -> dict:
    base = {
        "name": "Alface",
        "quantity": 10,
        "price": "2.50",
        "expiration_date": (today() + timedelta(days=30)).isoformat(),
    }
    return {**base, **changes}


NAN_PRICE = json.dumps(product_fields(price="?")).replace('"?"', "NaN")


@pytest.fixture(scope="module")
def visitor(world):
    return world.visitor()


@pytest.fixture(scope="module")
def tina(world):
    return world.farmer("Tina Castro")


@pytest.mark.parametrize(
    ("method", "path", "status_code", "message"),
    [
        ("GET", "/api/nao-existe", 404, "Recurso não encontrado"),
        ("DELETE", "/api/auth/me", 405, "Método não permitido"),
    ],
    ids=["unknown-path", "wrong-method"],
)
def test_unknown_path_and_method_answer_in_portuguese(visitor, method, path, status_code, message):
    response = visitor.client.request(method, path)

    assert response.status_code == status_code
    assert response.json()["detail"] == message


@pytest.mark.parametrize(
    ("who", "path", "body", "message"),
    [
        ("visitor", "/api/auth/register", "{", "O corpo do pedido não é um JSON válido"),
        ("tina", "/api/products", NAN_PRICE, "Informe um número finito"),
    ],
    ids=["not-json", "nan"],
)
def test_broken_body_is_a_validation_error(world, visitor, tina, who, path, body, message):
    actor = {"visitor": visitor, "tina": tina}[who]
    before = count_rows(world, User, Product)

    response = actor.post(path, content=body, headers=JSON)

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == message
    assert count_rows(world, User, Product) == before


def test_validation_error_never_repeats_the_value(visitor):
    short_password = "Curta12"
    body = {"name": "Vera Lopes", "email": email("Vera Lopes"), "password": short_password}

    response = visitor.post("/api/auth/register", json=body)

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "password"]
    assert short_password not in response.text


def test_null_character_is_refused(tina):
    response = tina.post("/api/products", json=product_fields(name="Alf\x00ace"))

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == "O texto tem um caractere inválido"
