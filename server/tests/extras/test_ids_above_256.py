# X9, com ids pequenos uma comparação de ids por identidade passava nos testes
from fastapi.testclient import TestClient
from sqlmodel import Session

from src.models.buyer import LinkStatus
from tests.support.seed import (
    add_building,
    add_farmer,
    add_interest,
    add_product,
    add_purchase,
    add_resident,
    add_user,
    login,
)

DELIVERED = {"status": "ENTREGUE"}
PNG_UPLOAD = {"content": b"\x89PNG\r\n\x1a\n" + bytes(56), "headers": {"Content-Type": "image/png"}}


def test_owners_keep_their_access_with_ids_above_256(client: TestClient, session: Session):
    # até 256 o Python guarda um objeto só por inteiro, e o is acertaria
    gina = add_user(session, "gina@example.com", name="Gina Alves", id=301)
    joao = add_user(session, "joao@example.com", name="João Lima", id=302)
    rita = add_user(session, "rita@example.com", name="Rita Souza", id=303)
    building = add_building(session, gina, id=304)
    farmer = add_farmer(session, joao, id=305)
    lettuce = add_product(session, farmer, id=306)
    buyer = add_resident(session, building, rita, link_status=LinkStatus.APROVADO, id=307)
    interest = f"/api/interests/{add_interest(session, buyer, lettuce, id=308).public_id}"
    first, second = (add_purchase(session, building, (lettuce, 1), id=n) for n in (309, 310))
    viewed, cancelled = f"/api/purchases/{first.public_id}", f"/api/purchases/{second.public_id}"
    spare = add_product(session, farmer, "Couve", id=311)
    product, part = f"/api/products/{lettuce.public_id}", f"{viewed}/parts/me/status"

    login(client, gina)
    contact = client.get(f"{product}/contact")
    sent = [
        ("manager asks for the contact", 200, contact),
        ("manager views the purchase", 200, client.get(viewed)),
        ("manager cancels the purchase", 200, client.post(f"{cancelled}/cancel")),
    ]
    login(client, joao)
    sent += [
        ("farmer views the part", 200, client.get(viewed)),
        ("farmer delivers the part", 200, client.patch(part, json=DELIVERED)),
        ("farmer changes the product", 200, client.patch(product, json={"quantity": 5})),
        ("farmer sends the picture", 200, client.post(f"{product}/picture", **PNG_UPLOAD)),
        ("farmer removes a product", 204, client.delete(f"/api/products/{spare.public_id}")),
    ]
    login(client, rita)
    review = f"{viewed}/farmers/{farmer.public_id}/reviews"
    sent += [
        ("resident reviews the farmer", 201, client.post(review, json={"rating": 4})),
        ("resident changes the interest", 200, client.patch(interest, json={"quantity": 3})),
        ("resident removes the interest", 204, client.delete(interest)),
    ]

    answers = [(request, response.status_code) for request, _, response in sent]
    assert answers == [(request, status) for request, status, _ in sent]
    assert contact.json()["recipient_name"] == "João L."
