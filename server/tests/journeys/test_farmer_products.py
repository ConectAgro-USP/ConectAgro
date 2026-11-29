from datetime import timedelta
from uuid import UUID

import pytest
from sqlmodel import select

from src.models.product import Product
from tests.support.clock import today
from tests.support.shop import expired, paused, without_stock

NO_COUNTS = {"all": 0, "available": 0, "hidden": 0, "sold_out": 0, "expiring_soon": 0}


def listed(actor, path: str, key: str = "public_id", **params) -> list:
    response = actor.get(path, params=params)
    assert response.status_code == 200
    return [item[key] for item in response.json()["items"]]


def fields(**changes) -> dict:
    base = {
        "name": "Couve",
        "quantity": 5,
        "price": "3.00",
        "expiration_date": (today() + timedelta(days=30)).isoformat(),
    }
    return {**base, **changes}


@pytest.fixture(scope="module")
def elisa(world):
    return world.farmer("Elisa Prado")


@pytest.fixture(scope="module")
def hugo(world):
    return world.farmer("Hugo Neves")


def test_product_is_published(world, elisa, hugo, story):
    story.product = world.product(elisa)

    assert story.product["unit"] == "kg"
    assert story.product["unit_locked"] is False
    assert story.product["public_id"] in listed(hugo, "/api/products")


@pytest.mark.parametrize(
    ("changes", "status_code", "message"),
    [
        ({"quantity": -1}, 422, "Informe um valor maior ou igual a 0"),
        ({"quantity": 0}, 201, None),
        ({"price": "999999.99"}, 201, None),
        ({"price": "1000000"}, 422, "Use no máximo 6 dígitos antes da vírgula"),
        ({"name": "A" * 101}, 422, "Informe no máximo 100 caracteres"),
        (
            {"expiration_date": (today() - timedelta(days=1)).isoformat()},
            422,
            "Não é possível cadastrar produto vencido",
        ),
    ],
    ids=["negative-quantity", "zero-quantity", "top-price", "over-price", "long-name", "expired"],
)
def test_product_field_limits(elisa, changes, status_code, message):
    response = elisa.post("/api/products", json=fields(**changes))

    assert response.status_code == status_code
    if status_code == 201:
        assert {key: response.json()[key] for key in changes} == changes
    else:
        assert response.json()["detail"][0]["msg"] == message


def test_my_products_count_what_expires_soon(world, elisa, hugo):
    days = [(today() + timedelta(days=n)).isoformat() for n in (0, 7, 8)]
    for day in days:
        world.product(elisa, expiration_date=day)

    response = elisa.get("/api/products/me")
    by_date = listed(hugo, "/api/products", "expiration_date", sort="latest_expiration")
    from_day_8 = listed(hugo, "/api/products", "expiration_date", expiration_from=days[2])

    assert response.status_code == 200
    expected = {"all": 6, "available": 5, "hidden": 1, "sold_out": 1, "expiring_soon": 2}
    assert response.json()["counts"] == expected
    month = fields()["expiration_date"]
    assert by_date == [month, month, *reversed(days)]
    assert sorted(from_day_8) == [days[2], month, month]


@pytest.mark.parametrize(
    "publish", [paused, without_stock, expired], ids=["paused", "without-stock", "expired"]
)
def test_product_out_of_sale_leaves_the_catalog(world, elisa, hugo, publish):
    public_id = publish(world, elisa)["public_id"]

    assert public_id not in listed(hugo, "/api/products")
    assert public_id in listed(elisa, "/api/products/me", availability="hidden")


def test_another_farmer_cannot_change_it(world, elisa, hugo, story):
    path = f"/api/products/{story.product['public_id']}"
    sent = [hugo.patch(path, json={"quantity": 1}), hugo.delete(path)]
    before = hugo.get("/api/products/me")
    theirs = f"/api/products/{expired(world, hugo, quantity=0)['public_id']}"
    after = hugo.get("/api/products/me")
    hers = elisa.get("/api/products/me")
    # a Elisa tem o id menor, e a recusa vale também no outro sentido
    sent += [elisa.patch(theirs, json={"quantity": 1}), elisa.delete(theirs)]

    assert [response.status_code for response in sent] == [403] * 4
    refused = ["Você só pode alterar seus produtos", "Você só pode deletar seus produtos"]
    assert [response.json()["detail"] for response in sent] == refused * 2
    assert [before.status_code, after.status_code, hers.status_code] == [200, 200, 200]
    assert (before.json()["items"], before.json()["counts"]) == ([], NO_COUNTS)
    # vencido sem estoque é vencido, e não esgotado
    assert after.json()["counts"] == {**NO_COUNTS, "all": 1, "hidden": 1}
    assert hers.json()["total"] == 9
    expected = {"all": 9, "available": 5, "hidden": 4, "sold_out": 2, "expiring_soon": 2}
    assert hers.json()["counts"] == expected


def test_product_is_removed(world, elisa, story):
    public_id = story.product["public_id"]
    path = f"/api/products/{public_id}"

    removed = elisa.delete(path)
    # o uuid nulo vem antes de todos, e nenhum produto o tem
    details = [elisa.get(f"/api/products/{each}") for each in (public_id, UUID(int=0))]

    assert removed.status_code == 204
    missing = (404, "Produto não encontrado")
    assert [(r.status_code, r.json().get("detail")) for r in details] == [missing, missing]
    with world.session() as db:
        stored = db.exec(select(Product).where(Product.public_id == UUID(public_id))).first()
        assert stored is None
