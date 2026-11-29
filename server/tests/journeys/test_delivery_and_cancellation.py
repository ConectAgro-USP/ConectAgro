from uuid import UUID

import pytest
from sqlmodel import select

from src.models.interest import Interest
from src.models.purchase import PurchasePart
from tests.support.shop import bought, buy, close_part, line, needs_of, purchase_of, stock_of, want


@pytest.fixture(scope="module")
def fred(world):
    return world.farmer("Fred Moraes")


@pytest.fixture(scope="module")
def gil(world, fred):
    # o Fred nasce antes, e B14-01 falha se a busca da parte aceitar id maior
    return world.farmer("Gil Santos")


@pytest.fixture(scope="module")
def helena(world):
    return world.manager("Helena Dias", building_name="Edifício Palmeira")


@pytest.fixture(scope="module")
def ivo(world, helena):
    return world.resident("Ivo Prado", helena)


@pytest.fixture(scope="module")
def lettuce(world, fred, tomato):
    # depois do tomate, para a parte do Gil vir antes da do Fred
    return world.product(fred, name="Alface")


@pytest.fixture(scope="module")
def tomato(world, gil):
    return world.product(gil, name="Tomate")


@pytest.fixture(scope="module")
def interest(ivo, tomato):
    response = want(ivo, tomato)
    assert response.status_code == 201, response.text
    return response.json()["public_id"]


def test_each_farmer_sees_only_its_part(fred, helena, ivo, lettuce, tomato, interest, story):
    response = buy(helena, line(lettuce, quantity=2), line(tomato, quantity=4))
    assert response.status_code == 201
    story.purchase = response.json()["public_id"]
    assert len(response.json()["purchase_parts"]) == 2

    seen = fred.get(f"/api/purchases/{story.purchase}")
    refused = ivo.get(f"/api/purchases/{story.purchase}")

    assert seen.status_code == 200
    parts = seen.json()["purchase_parts"]
    assert [part["farmer_public_id"] for part in parts] == [fred.profile()["farmer"]["public_id"]]
    assert refused.status_code == 403
    assert refused.json()["detail"] == "Você não tem acesso a esta compra"


def test_delivery_status_must_be_final(fred, story):
    response = close_part(fred, story.purchase, "EM PROGRESSO")

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == (
        "Escolha uma destas opções: 'ENTREGUE' ou 'CANCELADA'"
    )


def test_farmer_delivers_its_part(world, fred, helena, lettuce, story):
    response = close_part(fred, story.purchase, "ENTREGUE")

    assert response.status_code == 200
    assert response.json()["status"] == "ENTREGUE"
    assert response.json()["closed_at"] is not None
    purchase = purchase_of(helena, story.purchase)
    assert purchase["status"] == "EM PROGRESSO"
    assert purchase["closed_at"] is None
    assert stock_of(world, lettuce) == 8


def test_delivered_purchase_cannot_be_cancelled(helena, story):
    response = helena.post(f"/api/purchases/{story.purchase}/cancel")

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "A compra não pode ser cancelada depois que uma parte foi entregue"
    )


def test_farmer_cancellation_returns_the_stock(world, gil, helena, tomato, story):
    before = needs_of(helena)

    response = close_part(gil, story.purchase, "CANCELADA")

    assert response.status_code == 200
    purchase = purchase_of(helena, story.purchase)
    assert purchase["status"] == "ENTREGUE"
    assert purchase["closed_at"] is not None
    assert stock_of(world, tomato) == 10
    assert before == []
    assert needs_of(helena) == [(tomato["public_id"], 3, 1)]


def test_closed_part_does_not_change_again(fred, gil, story):
    for farmer, status in ((gil, "ENTREGUE"), (fred, "CANCELADA")):
        response = close_part(farmer, story.purchase, status)

        assert response.status_code == 409
        assert response.json()["detail"] == "Esta parte da compra já foi encerrada"


def test_manager_cancellation_returns_the_stock_once(world, helena, tomato):
    public_id = bought(helena, line(tomato, quantity=5))

    first = helena.post(f"/api/purchases/{public_id}/cancel")
    second = helena.post(f"/api/purchases/{public_id}/cancel")

    assert (first.status_code, second.status_code) == (200, 200)
    assert (first.json()["status"], second.json()["status"]) == ("CANCELADA", "CANCELADA")
    assert first.json()["closed_at"] is not None
    assert second.json()["closed_at"] == first.json()["closed_at"]
    assert stock_of(world, tomato) == 10


def test_buying_again_takes_the_same_interests(world, gil, helena, ivo, tomato, interest):
    response = buy(helena, line(tomato, quantity=2))

    assert response.status_code == 201
    part_id = UUID(response.json()["purchase_parts"][0]["public_id"])
    with world.session() as db:
        of_part = Interest.purchase_part.has(PurchasePart.public_id == part_id)
        linked = db.exec(select(Interest.public_id).where(of_part)).all()
    assert linked == [UUID(interest)]
    # entregue, o interesse pedido de novo volta às necessidades do prédio
    delivered = close_part(gil, response.json()["public_id"], "ENTREGUE")
    again = ivo.patch(f"/api/interests/{interest}", json={"quantity": 3})
    answers = (delivered.status_code, again.status_code, again.json().get("purchase"))
    assert answers == (200, 200, None)
    assert needs_of(helena) == [(tomato["public_id"], 3, 1)]
