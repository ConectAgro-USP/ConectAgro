import pytest
from sqlmodel import select

from src.models.purchase import Purchase
from tests.support.shop import buy, expired, line, stock_of

PRICE_CHANGED = "O preço do produto Tomate mudou, confira o resumo da compra"
UNIT_CHANGED = "A unidade do produto Tomate mudou. Confira o carrinho antes de confirmar"


def change(farmer, product: dict, **fields) -> None:
    response = farmer.patch(f"/api/products/{product['public_id']}", json=fields)
    assert response.status_code == 200, response.text


@pytest.fixture(scope="module")
def dario(world):
    return world.farmer("Dário Alves")


@pytest.fixture(scope="module")
def eva(world):
    return world.manager("Eva Campos", building_name="Edifício Buriti")


@pytest.fixture(scope="module")
def lettuce(world, dario):
    return world.product(dario, name="Alface", quantity=10)


@pytest.fixture(scope="module")
def tomato(world, dario, lettuce):
    # o alface nasce antes da Couve vencida, e B13-05 vê o estoque voltar
    return world.product(dario, name="Tomate", price="4.00")


def test_changed_price_stops_the_purchase(dario, eva, tomato):
    change(dario, tomato, price="4.50")

    # o preço de antes, abaixo do atual, e um acima dele
    sent = [buy(eva, line(tomato, price)) for price in ("4.00", "5.00")]

    assert [(r.status_code, r.json().get("detail")) for r in sent] == [(409, PRICE_CHANGED)] * 2


def test_changed_unit_stops_the_purchase(dario, eva, tomato):
    change(dario, tomato, unit="litro")

    # kg vem antes de litro na ordem alfabética, e unidade depois
    sent = [buy(eva, line(tomato, "4.50", unit=unit)) for unit in ("kg", "unidade")]

    assert [(r.status_code, r.json().get("detail")) for r in sent] == [(409, UNIT_CHANGED)] * 2


def test_paused_product_stops_the_purchase(dario, eva, tomato):
    change(dario, tomato, is_available=False)

    response = buy(eva, line(tomato, "4.50", unit="litro"))

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "O produto Tomate está indisponível e não pode ser comprado"
    )


def test_expired_product_stops_the_purchase(world, dario, eva, story):
    story.expired = expired(world, dario, name="Couve")

    response = buy(eva, line(story.expired, "2.50"))

    assert response.status_code == 409
    assert response.json()["detail"] == "O produto Couve está vencido e não pode ser comprado"


def test_refused_purchase_changes_nothing(world, dario, eva, lettuce, story):
    items = (line(lettuce, "2.50"), line(story.expired, "2.50"))
    response = buy(eva, *items)
    removed = dario.delete(f"/api/products/{story.expired['public_id']}")
    missing = buy(eva, *items)

    assert response.status_code == 409
    assert response.json()["detail"] == "O produto Couve está vencido e não pode ser comprado"
    assert (removed.status_code, missing.status_code) == (204, 404)
    assert missing.json()["detail"] == "Produto não encontrado"
    assert stock_of(world, lettuce) == 10
    with world.session() as db:
        assert db.exec(select(Purchase)).all() == []


def test_price_written_another_way_is_the_same(eva, lettuce):
    response = buy(eva, line(lettuce, "2.5", unit="kg"))

    assert response.status_code == 201
