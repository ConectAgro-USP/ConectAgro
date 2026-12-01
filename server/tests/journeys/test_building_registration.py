import pytest
from sqlmodel import select

from src.models.apartment import Apartment
from tests.support.data import cnpj, cpf, with_wrong_check_digit
from tests.support.places import BUILDING_POINT

CARLA_ZIP = "04000000"
GOOD = cnpj(2001)
MISSING = cnpj(2002)
MISSING_BELOW = cnpj(2000)
INACTIVE = cnpj(2003)
WRONG_CNPJ = with_wrong_check_digit(cnpj(2004))
AURORA_ADDRESS = "Avenida Paulista, 1000 - Bela Vista, São Paulo"
FIRST_TWENTY = ["Edifício Aurora", *(f"Edifício Torre {n:02d}" for n in range(19))]


def masked(tax_id: str) -> str:
    return f"{tax_id[:2]}.{tax_id[2:5]}.{tax_id[5:8]}/{tax_id[8:12]}-{tax_id[12:]}"


@pytest.fixture(scope="module", autouse=True)
def registries(world):
    world.brasilapi.add(CARLA_ZIP, BUILDING_POINT)
    world.cnpja.add(GOOD, "Edifício Aurora")
    world.cnpja.fail(MISSING, "not_found")
    world.cnpja.fail(MISSING_BELOW, "not_found")
    world.cnpja.add(INACTIVE, "Edifício Velho", status="Baixada")


@pytest.fixture(scope="module")
def carla(world):
    return world.account("Carla Pires")


@pytest.fixture(scope="module")
def caio(world):
    return world.account("Caio Dias")


@pytest.fixture(scope="module")
def towers(world):
    # com elas, 21 prédios casam o nome de 3 letras, e a busca devolve só 20
    return [
        world.manager(f"Síndico {n:02d}", building_name=f"Edifício Torre {n:02d}")
        for n in range(20)
    ]


@pytest.mark.parametrize(
    ("tax_id", "message", "lookups"),
    [
        (WRONG_CNPJ, "CNPJ inválido", 0),
        (MISSING, "CNPJ não encontrado", 1),
        (INACTIVE, "CNPJ não está ativo", 1),
    ],
    ids=["wrong-check-digit", "not-registered", "inactive"],
)
def test_invalid_tax_ids_are_refused(world, carla, tax_id, message, lookups):
    response = carla.get("/api/profiles/apartment/preview", params={"cnpj": tax_id})

    assert response.status_code == 422
    assert response.json()["detail"] == message
    assert world.cnpja.requests_for(tax_id) == lookups


def test_preview_shows_the_building(carla):
    response = carla.get("/api/profiles/apartment/preview", params={"cnpj": masked(GOOD)})

    assert response.status_code == 200
    assert response.json()["building_name"] == "Edifício Aurora"
    assert response.json()["address"] == AURORA_ADDRESS


def test_building_is_registered_with_one_registry_lookup(world, carla):
    body = {
        "cpf": cpf(2001),
        "cellphone": "(11) 94464-4502",
        "building_cnpj": GOOD,
        "zip_code": CARLA_ZIP,
    }

    response = carla.post("/api/profiles/apartment", json=body)

    assert response.status_code == 201
    assert response.json()["apartment"]["zip_code"] == CARLA_ZIP
    assert world.cnpja.requests_for(GOOD) == 1
    with world.session() as db:
        building = db.exec(select(Apartment).where(Apartment.building_cnpj == GOOD)).one()
        point = (building.latitude, building.longitude)
        assert point == BUILDING_POINT


def test_failed_change_keeps_the_building(carla):
    before = carla.profile()

    # um CNPJ menor e um maior que o da Carla, os dois inexistentes
    responses = [
        carla.patch("/api/profiles/me", json={"name": "Carla Nova", "building_cnpj": tax_id})
        for tax_id in (MISSING_BELOW, MISSING)
    ]

    assert [response.status_code for response in responses] == [422, 422]
    assert [response.json()["detail"] for response in responses] == ["CNPJ não encontrado"] * 2
    assert carla.profile() == before


def test_building_is_found_by_tax_id_or_name(caio):
    by_tax_id = caio.get("/api/apartments", params={"cnpj": masked(GOOD)})
    by_name = caio.get("/api/apartments", params={"name": "edificio aurora"})

    assert by_tax_id.status_code == by_name.status_code == 200
    assert by_tax_id.json() == by_name.json()
    [match] = by_tax_id.json()
    assert match["building_name"] == "Edifício Aurora"
    assert match["manager_short_name"] == "Carla P."


@pytest.mark.parametrize(
    ("name", "status_code", "message"),
    [("Ed", 422, "Informe ao menos 3 letras do nome do prédio"), ("Edi", 200, None)],
    ids=["two-letters", "three-letters"],
)
@pytest.mark.usefixtures("towers")
def test_name_search_needs_three_letters(caio, name, status_code, message):
    response = caio.get("/api/apartments", params={"name": name})

    assert response.status_code == status_code
    if message is None:
        assert [match["building_name"] for match in response.json()] == FIRST_TWENTY
    else:
        assert response.json()["detail"] == message
