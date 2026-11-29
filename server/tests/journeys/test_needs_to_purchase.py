from uuid import UUID, uuid4

import pytest
from sqlmodel import select

from src.models.interest import Interest
from src.models.purchase import PurchasePart
from tests.support.clock import today
from tests.support.shop import buy, catalog_ids, line, needs_of, stock_of, want

NAME = "Tomate"
STOCK = 6


@pytest.fixture(scope="module")
def yuri(world):
    return world.farmer("Yuri Santos")


@pytest.fixture(scope="module")
def beto(world):
    # a conta é mais velha que a da síndica, e o vínculo vem depois do prédio
    return world.account("Beto Lins")


@pytest.fixture(scope="module")
def zelia(world, beto):
    manager = world.manager("Zélia Prado", building_name="Edifício Aroeira")
    world.resident(beto, manager)
    return manager


@pytest.fixture(scope="module")
def alba(world, zelia):
    return world.resident("Alba Neves", zelia)


@pytest.fixture(scope="module")
def cora(world, zelia):
    return world.resident("Cora Maia", zelia)


def test_needs_add_up_the_approved_residents(world, yuri, zelia, alba, beto, cora, story):
    story.product = world.product(yuri, name=NAME, quantity=STOCK, expiration_date=today())
    story.interests = {}
    for resident, quantity in ((alba, 2), (beto, 3), (cora, 4)):
        created = want(resident, story.product, quantity)
        assert created.status_code == 201
        story.interests[resident.name] = created.json()["public_id"]
    before = needs_of(zelia)
    cora_id = cora.profile()["buyer"]["public_id"]

    rejected = zelia.post(f"/api/apartments/me/buyers/{cora_id}/reject")

    assert rejected.status_code == 200
    assert before == [(story.product["public_id"], 9, 3)]
    assert needs_of(zelia) == [(story.product["public_id"], 5, 2)]


@pytest.mark.parametrize(
    ("asker", "recipient", "message"),
    [
        ("manager", "Yuri S.", f"Olá, Yuri S.! Tenho interesse no seu produto {NAME}."),
        (
            "resident",
            "Zélia P.",
            f"Olá, Zélia P.! Tenho interesse no produto {NAME} do agricultor Yuri S.",
        ),
    ],
    ids=["manager", "resident"],
)
def test_contact_goes_to_the_right_person(
    yuri, zelia, alba, beto, story, asker, recipient, message
):
    askers, called = {"manager": ([zelia], yuri), "resident": ([alba, beto], zelia)}[asker]
    phone = called.profile()["cellphone"]

    for actor in askers:
        response = actor.get(f"/api/products/{story.product['public_id']}/contact")

        assert response.status_code == 200
        assert response.json()["recipient_name"] == recipient
        assert response.json()["cellphone"] == phone
        assert response.json()["message"] == message


@pytest.mark.parametrize(
    ("items_of", "message"),
    [
        (lambda _product: [], "Envie ao menos 1 item"),
        (lambda product: [line(product)] * 2, "O mesmo produto aparece mais de uma vez na compra"),
        (
            lambda _product: [line({"public_id": str(uuid4())}) for _ in range(101)],
            "Envie no máximo 100 itens",
        ),
    ],
    ids=["no-items", "repeated-product", "over-the-limit"],
)
def test_purchase_needs_valid_items(zelia, story, items_of, message):
    response = buy(zelia, *items_of(story.product))

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == message


def test_delivery_date_cannot_be_in_the_past(zelia, story):
    response = buy(zelia, line(story.product), days=-1)

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == (
        "A data prevista de entrega não pode estar no passado"
    )


def test_quantity_above_the_stock_is_refused(world, zelia, story):
    response = buy(zelia, line(story.product, quantity=STOCK + 1))

    assert response.status_code == 409
    assert response.json()["detail"] == f"O produto {NAME} não tem a quantidade pedida"
    assert stock_of(world, story.product) == STOCK


def test_purchase_takes_the_whole_stock(world, yuri, zelia, alba, beto, story):
    assert story.product["public_id"] in catalog_ids(yuri, q=NAME)

    response = buy(zelia, line(story.product, quantity=STOCK))

    assert response.status_code == 201
    assert response.json()["status"] == "EM PROGRESSO"
    part_id = UUID(response.json()["purchase_parts"][0]["public_id"])
    with world.session() as db:
        of_part = Interest.purchase_part.has(PurchasePart.public_id == part_id)
        linked = db.exec(select(Interest.public_id).where(of_part))
        assert {str(public_id) for public_id in linked} == {
            story.interests[alba.name],
            story.interests[beto.name],
        }
    assert stock_of(world, story.product) == 0
    assert needs_of(zelia) == []
    assert story.product["public_id"] not in catalog_ids(yuri, q=NAME)


def test_rejected_resident_stays_out_of_the_purchase(world, cora, story):
    with world.session() as db:
        public_id = UUID(story.interests[cora.name])
        stored = db.exec(select(Interest).where(Interest.public_id == public_id)).one()
        assert stored.purchase_part_id is None
