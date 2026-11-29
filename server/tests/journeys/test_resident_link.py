import pytest
from sqlmodel import select

from src.models.user import User
from tests.support.data import cpf

PENDING = "Seu vínculo com o prédio está aguardando aprovação do síndico"
REFUSED = "Seu vínculo com o prédio foi recusado pelo síndico"


def building_of(manager) -> str:
    return manager.profile()["apartment"]["public_id"]


def request_id(resident) -> str:
    return resident.profile()["buyer"]["public_id"]


def emails(manager, link_status: str) -> list[str | None]:
    response = manager.get("/api/apartments/me/buyers", params={"status": link_status})
    assert response.status_code == 200
    return [item["user"]["email"] for item in response.json()["items"]]


@pytest.fixture(scope="module")
def lucia(world):
    return world.manager("Lúcia Matos", building_name="Edifício Lírio")


@pytest.fixture(scope="module")
def otavio(world):
    return world.manager("Otávio Dias", building_name="Edifício Cedro")


@pytest.fixture(scope="module")
def davi(world):
    return world.account("Davi Rocha")


def test_request_starts_pending(world, lucia, davi):
    body = {
        "cpf": cpf(3001),
        "cellphone": "(11) 94464-4502",
        "apartment_public_id": building_of(lucia),
        "unit": "42",
    }

    response = davi.post("/api/profiles/buyer", json=body)

    assert response.status_code == 201
    assert response.json()["buyer"]["link_status"] == "PENDENTE"
    with world.session() as db:
        user = db.exec(select(User).where(User.email == davi.email)).one()
        assert user.buyer.link_requested_at is not None


@pytest.mark.parametrize(
    ("block", "status_code"),
    [("A" * 10, 200), ("A" * 11, 422)],
    ids=["ten-characters", "eleven-characters"],
)
def test_block_length_limit(davi, block, status_code):
    response = davi.patch("/api/profiles/me", json={"block": block})

    assert response.status_code == status_code
    if status_code == 200:
        assert response.json()["buyer"]["block"] == block
    else:
        assert response.json()["detail"][0]["msg"] == "Informe no máximo 10 caracteres"


def test_pending_resident_waits_outside(davi):
    response = davi.get("/api/farmers")

    assert response.status_code == 403
    assert response.json()["detail"] == PENDING


def test_manager_approves_and_stops_seeing_the_email(lucia, davi):
    assert emails(lucia, "PENDENTE") == [davi.email]

    response = lucia.post(f"/api/apartments/me/buyers/{request_id(davi)}/approve")

    assert response.status_code == 200
    assert response.json()["link_status"] == "APROVADO"
    assert response.json()["user"]["email"] is None
    assert emails(lucia, "PENDENTE") == []
    assert emails(lucia, "APROVADO") == [None]
    farmers = davi.get("/api/farmers")
    assert farmers.status_code == 200
    assert farmers.json()["items"] == []


def test_changing_the_unit_asks_for_approval_again(davi):
    # a página do vínculo manda os campos a cada salvamento
    same = davi.patch("/api/profiles/me", json={"unit": "42"})
    response = davi.patch("/api/profiles/me", json={"unit": "43"})

    assert same.status_code == 200
    assert same.json()["buyer"]["link_status"] == "APROVADO"
    assert response.status_code == 200
    assert response.json()["buyer"]["unit"] == "43"
    assert response.json()["buyer"]["link_status"] == "PENDENTE"


def test_manager_rejects_the_request(lucia, davi):
    response = lucia.post(f"/api/apartments/me/buyers/{request_id(davi)}/reject")

    assert response.status_code == 200
    assert response.json()["link_status"] == "RECUSADO"
    farmers = davi.get("/api/farmers")
    assert farmers.status_code == 403
    assert farmers.json()["detail"] == REFUSED


def test_rejected_resident_asks_again(lucia, davi):
    body = {"apartment_public_id": building_of(lucia), "unit": "43"}

    response = davi.patch("/api/profiles/me", json=body)

    assert response.status_code == 200
    assert response.json()["buyer"]["link_status"] == "PENDENTE"


def test_pending_request_moves_to_another_building(lucia, otavio, davi):
    assert emails(lucia, "PENDENTE") == [davi.email]
    assert emails(otavio, "PENDENTE") == []

    response = davi.patch("/api/profiles/me", json={"apartment_public_id": building_of(otavio)})

    assert response.status_code == 200
    assert emails(lucia, "PENDENTE") == []
    assert emails(otavio, "PENDENTE") == [davi.email]


def test_manager_cannot_answer_for_another_building(lucia, davi):
    response = lucia.post(f"/api/apartments/me/buyers/{request_id(davi)}/approve")

    assert response.status_code == 404
    assert response.json()["detail"] == "Morador não encontrado"
    assert davi.profile()["buyer"]["link_status"] == "PENDENTE"
