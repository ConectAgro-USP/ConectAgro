from datetime import UTC, datetime

import pytest
from fastapi import status
from fastapi.testclient import TestClient
from sqlmodel import Session

from src.models.apartment import Apartment
from src.models.farmer import Farmer
from src.models.product import Product
from src.models.purchase import Purchase, PurchaseStatus
from src.models.review import Review
from tests.helpers import add_product, add_purchase, login
from tests.queries import counted_queries

OWN_REVIEWS_URL = "/api/farmers/me/reviews"
PUBLIC_FIELDS = {"public_id", "rating", "comment", "created_at", "updated_at"}


@pytest.fixture
def mandioca(session: Session, joao: Farmer) -> Product:
    return add_product(session, joao, "Mandioca")


@pytest.fixture
def alface(session: Session, joao: Farmer, mandioca: Product) -> Product:
    return add_product(session, joao, "Alface")


@pytest.fixture
def banana(session: Session, maria: Farmer) -> Product:
    return add_product(session, maria, "Banana")


def day(number: int) -> datetime:
    return datetime(2026, 11, number, 15, 30, tzinfo=UTC)


def deliver(
    session: Session,
    building: Apartment,
    items: list[tuple[Product, int]],
    closed_at: dict[int, datetime],
) -> Purchase:
    purchase = add_purchase(session, building, *items, status=PurchaseStatus.ENTREGUE)
    for part in purchase.purchase_parts:
        part.closed_at = closed_at[part.farmer_id]
    session.commit()
    return purchase


def review(session: Session, building: Apartment, purchase: Purchase, farmer: Farmer) -> None:
    session.add(
        Review(purchase_id=purchase.id, farmer_id=farmer.id, apartment_id=building.id, rating=5)
    )
    session.commit()


def test_own_reviews_name_delivered_products(
    client: TestClient,
    session: Session,
    building: Apartment,
    joao: Farmer,
    maria: Farmer,
    mandioca: Product,
    alface: Product,
    banana: Product,
):
    items = [(alface, 1), (banana, 3), (mandioca, 2)]
    purchase = deliver(session, building, items, {joao.id: day(19), maria.id: day(25)})
    review(session, building, purchase, joao)
    login(client, joao.user)

    [own] = client.get(OWN_REVIEWS_URL).json()["reviews"]

    assert own["product_names"] == ["Mandioca", "Alface"]


def test_own_reviews_carry_delivery_date(
    client: TestClient,
    session: Session,
    building: Apartment,
    joao: Farmer,
    maria: Farmer,
    mandioca: Product,
    alface: Product,
    banana: Product,
):
    first = deliver(
        session, building, [(banana, 1), (mandioca, 1)], {joao.id: day(19), maria.id: day(25)}
    )
    second = deliver(
        session, building, [(alface, 1), (banana, 1)], {joao.id: day(22), maria.id: day(28)}
    )
    review(session, building, first, joao)
    review(session, building, second, joao)
    login(client, joao.user)

    reviews = client.get(OWN_REVIEWS_URL).json()["reviews"]

    assert [own["product_names"] for own in reviews] == [["Alface"], ["Mandioca"]]
    assert [own["delivered_at"][:16] for own in reviews] == ["2026-11-22T15:30", "2026-11-19T15:30"]


def test_public_reviews_stay_without_products(
    client: TestClient, session: Session, building: Apartment, joao: Farmer, mandioca: Product
):
    purchase = deliver(session, building, [(mandioca, 1)], {joao.id: day(19)})
    review(session, building, purchase, joao)

    response = client.get(f"/api/farmers/{joao.public_id}/reviews")

    assert [set(item) for item in response.json()["items"]] == [PUBLIC_FIELDS]


def test_own_reviews_query_count_does_not_grow(
    client: TestClient, session: Session, building: Apartment, joao: Farmer, maria: Farmer
):
    def deliver_and_review(number: int) -> None:
        items = [(add_product(session, joao, f"Mandioca {number}"), 1)]
        items.append((add_product(session, maria, f"Banana {number}"), 1))
        purchase = deliver(session, building, items, {joao.id: day(19), maria.id: day(25)})
        review(session, building, purchase, joao)

    deliver_and_review(0)
    login(client, joao.user)
    with counted_queries(session) as one_review:
        client.get(OWN_REVIEWS_URL)
    for number in range(1, 5):
        deliver_and_review(number)

    with counted_queries(session) as five_reviews:
        body = client.get(OWN_REVIEWS_URL).json()

    assert body["reviews_count"] == 5
    assert len(five_reviews) == len(one_review)


def test_own_reviews_allow_missing_delivery_date(
    client: TestClient, session: Session, building: Apartment, joao: Farmer, mandioca: Product
):
    purchase = add_purchase(session, building, (mandioca, 1), status=PurchaseStatus.ENTREGUE)
    review(session, building, purchase, joao)
    login(client, joao.user)

    response = client.get(OWN_REVIEWS_URL)

    assert response.status_code == status.HTTP_200_OK
    [own] = response.json()["reviews"]
    assert (own["delivered_at"], own["product_names"]) == (None, ["Mandioca"])
