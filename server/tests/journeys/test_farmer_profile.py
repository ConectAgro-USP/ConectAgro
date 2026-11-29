import pytest
from sqlmodel import select

from src.models.user import User
from tests.support.data import cnpj, cpf, with_wrong_check_digit
from tests.support.places import BUILDING_POINT

MAIN = "01310200"
NO_COORDS = "05000000"
TIMEOUT = "06000000"
OTHER = "01000000"
OTHER_POINT = (-22.9068, -47.0626)
PHONE = "(11) 94464-4502"
JOAO_CPF = cpf(1001)
WRONG_CPF = with_wrong_check_digit(cpf(1002))
NOT_ON_MAP = (
    "Não conseguimos localizar este CEP no mapa. Informe um CEP próximo, como o de uma rua "
    "vizinha, ou o CEP geral da sua cidade, que termina em 000"
)
UNAVAILABLE = "Não foi possível consultar o CEP ou o CNPJ agora. Tente novamente mais tarde"


def farmer_body(**changes) -> dict:
    body = {"cpf": JOAO_CPF, "cellphone": PHONE, "farm_name": "Sítio Boa Vista", "zip_code": MAIN}
    return body | changes


@pytest.fixture(scope="module", autouse=True)
def zip_codes(world):
    world.brasilapi.add(MAIN, BUILDING_POINT)
    world.brasilapi.add(NO_COORDS, None)
    world.brasilapi.fail(TIMEOUT, "timeout")
    world.brasilapi.add(OTHER, OTHER_POINT)


@pytest.fixture(scope="module")
def joao(world):
    return world.account("João Lima")


@pytest.fixture(scope="module")
def joana(world):
    return world.account("Joana Reis")


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"cpf": WRONG_CPF}, "Não é um CPF válido"),
        ({"cellphone": "(23) 94464-4502"}, "O DDD 23 é inválido"),
    ],
    ids=["wrong-check-digit", "invalid-area-code"],
)
def test_invalid_documents_are_refused(joao, changes, message):
    response = joao.post("/api/profiles/farmer", json=farmer_body(**changes))

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == message


@pytest.mark.parametrize(
    ("zip_code", "message", "lookups"),
    [
        ("1310200", "CEP inválido", 0),
        (NO_COORDS, NOT_ON_MAP, 1),
    ],
    ids=["seven-digits", "without-coordinates"],
)
def test_zip_code_must_be_found_on_the_map(world, joao, zip_code, message, lookups):
    response = joao.post("/api/profiles/farmer", json=farmer_body(zip_code=zip_code))

    assert response.status_code == 422
    assert response.json()["detail"] == message
    assert world.brasilapi.requests_for(zip_code) == lookups


def test_lookup_timeout_answers_503(world, joao):
    response = joao.post("/api/profiles/farmer", json=farmer_body(zip_code=TIMEOUT))

    assert response.status_code == 503
    assert response.json()["detail"] == UNAVAILABLE
    assert world.brasilapi.requests_for(TIMEOUT) == 2


def test_farmer_profile_is_created(world, joao):
    masked = f"{JOAO_CPF[:3]}.{JOAO_CPF[3:6]}.{JOAO_CPF[6:9]}-{JOAO_CPF[9:]}"

    response = joao.post("/api/profiles/farmer", json=farmer_body(cpf=masked, zip_code="01310-200"))

    assert response.status_code == 201
    assert response.json()["profile_type"] == "farmer"
    assert "cpf" not in response.json()
    with world.session() as db:
        user = db.exec(select(User).where(User.email == joao.email)).one()
        assert user.cpf == JOAO_CPF
        point = (user.farmer.latitude, user.farmer.longitude)
        assert point == BUILDING_POINT


def test_second_profile_is_refused(joao):
    body = {"cpf": JOAO_CPF, "cellphone": PHONE, "building_cnpj": cnpj(1003), "zip_code": MAIN}

    response = joao.post("/api/profiles/apartment", json=body)

    assert response.status_code == 409
    assert response.json()["detail"] == "Você já tem um perfil"


def test_document_of_another_account_is_refused(joana):
    response = joana.post("/api/profiles/farmer", json=farmer_body())

    assert response.status_code == 409
    assert response.json()["detail"] == "CPF já cadastrado"


def test_known_zip_code_is_not_looked_up_again(world, joana):
    body = farmer_body(cpf=cpf(1004), zip_code="01310-200")

    response = joana.post("/api/profiles/farmer", json=body)

    assert response.status_code == 201
    assert world.brasilapi.requests_for(MAIN) == 1


def test_new_zip_code_moves_the_farm(world, joao):
    farms = []
    # um CEP menor que o atual, e depois a volta ao primeiro, que é maior
    for zip_code in (OTHER, MAIN):
        response = joao.patch("/api/profiles/me", json={"zip_code": zip_code})
        assert response.status_code == 200
        with world.session() as db:
            farm = db.exec(select(User).where(User.email == joao.email)).one().farmer
            farms.append((farm.zip_code, (farm.latitude, farm.longitude)))

    assert farms == [(OTHER, OTHER_POINT), (MAIN, BUILDING_POINT)]


def test_field_of_another_profile_changes_nothing(joao):
    body = {"name": "João Novo", "building_cnpj": cnpj(1003)}

    response = joao.patch("/api/profiles/me", json=body)

    assert response.status_code == 422
    assert response.json()["detail"] == "O campo building_cnpj não faz parte do seu perfil"
    assert joao.profile()["name"] == joao.name
