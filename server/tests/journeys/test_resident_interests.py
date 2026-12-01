import pytest
from sqlmodel import select

from src.models.interest import Interest
from tests.support.clock import today
from tests.support.shop import expired, interests_of, paused, want, without_stock

OUT_OF_SALE = "Este produto não está mais disponível no catálogo"
UNIT_CHANGED = "A unidade do produto mudou. Confira a página antes de continuar"


@pytest.fixture(scope="module")
def paulo(world):
    return world.farmer("Paulo Reis")


@pytest.fixture(scope="module")
def rita(world):
    return world.manager("Rita Campos", building_name="Edifício Ipê")


@pytest.fixture(scope="module")
def sara(world, rita):
    return world.resident("Sara Lopes", rita)


@pytest.fixture(scope="module")
def teo(world, rita):
    return world.resident("Téo Brito", rita)


def test_interest_is_registered(world, paulo, sara, story):
    story.product = world.product(paulo, name="Tomate", price="6.00")

    response = want(sara, story.product, unit="kg")

    assert response.status_code == 201
    assert response.json()["product_status"] == "Disponível"
    assert response.json()["purchase"] is None
    story.interest = response.json()
    with world.session() as db:
        stored = db.exec(select(Interest)).one()
        assert str(stored.public_id) == story.interest["public_id"]
        assert stored.quantity == 3
    mine = paulo.get("/api/products/me").json()["items"]
    assert {item["public_id"]: item["unit_locked"] for item in mine} == {
        story.product["public_id"]: True
    }


def test_quantity_must_be_positive(sara, story):
    response = want(sara, story.product, quantity=0)

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == "Informe um valor maior que 0"


def test_second_interest_in_the_product_is_refused(sara, story):
    response = want(sara, story.product)

    assert response.status_code == 409
    assert response.json()["detail"] == "Interesse nesse produto já registrado"


def test_unit_seen_on_the_page_must_match(sara, story):
    path = f"/api/interests/{story.interest['public_id']}"
    # duzia vem antes de kg na ordem alfabética, e unidade depois
    stale = [want(sara, story.product, unit=unit) for unit in ("duzia", "unidade")]
    stale += [sara.patch(path, json={"unit": unit}) for unit in ("duzia", "unidade")]
    same = sara.patch(path, json={"unit": "kg"})

    assert [(r.status_code, r.json().get("detail")) for r in stale] == [(409, UNIT_CHANGED)] * 4
    assert (same.status_code, same.json().get("quantity")) == (200, 3)


@pytest.mark.parametrize(
    "publish", [paused, without_stock, expired], ids=["paused", "without-stock", "expired"]
)
def test_product_out_of_sale_refuses_interest(world, paulo, sara, publish):
    product = publish(world, paulo)

    response = want(sara, product)

    assert response.status_code == 409
    assert response.json()["detail"] == OUT_OF_SALE


def test_product_expiring_today_still_accepts(world, paulo, teo, story):
    product = world.product(paulo, name="Hoje", expiration_date=today())

    response = want(teo, product)

    assert response.status_code == 201
    story.teo_interest = response.json()["public_id"]


def test_estimated_total_follows_the_quantity(sara, story):
    changed = sara.patch(f"/api/interests/{story.interest['public_id']}", json={"quantity": 5})

    assert changed.status_code == 200
    assert sara.get("/api/interests/me").json()["estimated_total"] == "30.00"


def test_only_the_owner_changes_the_interest(sara, teo, story):
    of_sara = f"/api/interests/{story.interest['public_id']}"
    of_teo = f"/api/interests/{story.teo_interest}"
    changed = [teo.patch(of_sara, json={"quantity": 1}), sara.patch(of_teo, json={"quantity": 1})]
    removed = [teo.delete(of_sara), sara.delete(of_teo)]

    assert [r.status_code for r in changed + removed] == [403] * 4
    assert {r.json()["detail"] for r in changed} == {"Você só pode alterar seus interesses"}
    assert {r.json()["detail"] for r in removed} == {"Você só pode excluir seus interesses"}


def test_interest_outlives_the_removed_product(paulo, sara, story):
    path = f"/api/interests/{story.interest['public_id']}"

    removed = paulo.delete(f"/api/products/{story.product['public_id']}")
    [interest] = interests_of(sara)
    kept = sara.patch(path, json={"quantity": 5})
    lowered = sara.patch(path, json={"quantity": 4})
    raised = sara.patch(path, json={"quantity": 6})
    deleted = sara.delete(path)

    assert (removed.status_code, deleted.status_code) == (204, 204)
    assert interest["product"] is None
    assert interest["product_name"] == "Tomate"
    assert interest["product_status"] == "Indisponível"
    assert (kept.status_code, lowered.status_code, lowered.json().get("quantity")) == (200, 200, 4)
    assert (raised.status_code, raised.json().get("detail")) == (409, OUT_OF_SALE)
