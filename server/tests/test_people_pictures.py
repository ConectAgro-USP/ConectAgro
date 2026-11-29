from fastapi.testclient import TestClient
from sqlmodel import Session

from src.models.apartment import Apartment
from src.models.buyer import LinkStatus
from src.models.farmer import Farmer
from src.models.purchase import PurchaseStatus
from src.models.user import User
from tests.helpers import (
    add_product,
    add_purchase,
    add_purchase_from,
    add_resident,
    add_user,
    login,
    reviews_url,
)

GOOGLE_PHOTO = "https://lh3.googleusercontent.com/a/joao=s96-c"
SAVED_PHOTO = "/api/profiles/pictures/0b0c4c0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e?v=abcdef123456"
DELIVERED = PurchaseStatus.ENTREGUE


def set_picture(session: Session, user: User, picture_url: str | None) -> None:
    user.picture_url = picture_url
    session.commit()


def test_nearby_farmers_carry_picture_url(
    client: TestClient,
    session: Session,
    manager: User,
    building: Apartment,
    joao: Farmer,
    maria: Farmer,
):
    set_picture(session, joao.user, GOOGLE_PHOTO)
    login(client, manager)

    items = client.get("/api/farmers").json()["items"]

    pictures = {item["public_id"]: item["picture_url"] for item in items}
    assert pictures == {str(joao.public_id): GOOGLE_PHOTO, str(maria.public_id): None}


def test_residents_carry_picture_url(
    client: TestClient, session: Session, manager: User, building: Apartment
):
    bia = add_user(session, "bia@example.com", name="Bia Lima")
    caio = add_user(session, "caio@example.com", name="Caio Lima")
    set_picture(session, bia, SAVED_PHOTO)
    add_resident(session, building, bia, unit="11")
    add_resident(session, building, caio, unit="12", link_status=LinkStatus.APROVADO)
    login(client, manager)

    residents = client.get("/api/apartments/me/buyers").json()["items"]

    pictures = {resident["user"]["name"]: resident["user"]["picture_url"] for resident in residents}
    assert pictures == {"Bia Lima": SAVED_PHOTO, "Caio Lima": None}


def test_reviewables_carry_farmer_picture_url(
    client: TestClient,
    session: Session,
    manager: User,
    building: Apartment,
    joao: Farmer,
    maria: Farmer,
):
    add_purchase_from(session, building.id, (joao, DELIVERED), (maria, DELIVERED))
    set_picture(session, maria.user, SAVED_PHOTO)
    login(client, manager)

    items = client.get("/api/purchases/reviewable").json()["items"]

    pictures = {item["farmer_public_id"]: item["farmer_picture_url"] for item in items}
    assert pictures == {str(joao.public_id): None, str(maria.public_id): SAVED_PHOTO}


def test_author_reviews_carry_farmer_picture_url(
    client: TestClient,
    session: Session,
    manager: User,
    building: Apartment,
    joao: Farmer,
    maria: Farmer,
):
    bought = add_purchase_from(session, building.id, (joao, DELIVERED), (maria, DELIVERED))
    set_picture(session, joao.user, GOOGLE_PHOTO)
    login(client, manager)
    for farmer in (joao, maria):
        client.post(reviews_url(bought, farmer), json={"rating": 5})

    items = client.get("/api/reviews/me").json()["items"]

    pictures = {item["farmer_public_id"]: item["farmer_picture_url"] for item in items}
    assert pictures == {str(joao.public_id): GOOGLE_PHOTO, str(maria.public_id): None}


def test_building_purchases_carry_farmer_picture_url(
    client: TestClient,
    session: Session,
    manager: User,
    building: Apartment,
    joao: Farmer,
    maria: Farmer,
):
    items = [(add_product(session, farmer, "Alface"), 1) for farmer in (joao, maria)]
    add_purchase(session, building, *items)
    set_picture(session, maria.user, SAVED_PHOTO)
    login(client, manager)

    [purchase] = client.get("/api/apartments/me/purchases").json()["items"]

    parts = purchase["purchase_parts"]
    pictures = {part["farmer_public_id"]: part["farmer_picture_url"] for part in parts}
    assert pictures == {str(joao.public_id): None, str(maria.public_id): SAVED_PHOTO}
