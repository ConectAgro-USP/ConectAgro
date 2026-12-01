# X6, dois pedidos ao mesmo tempo repetiam perfil, CPF, interesse ou e-mail
import httpx
import pytest
from fastapi import status
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from src.api.deps import get_brasilapi_connector
from src.auth.oauth import oauth
from src.connectors.brasilapi import BrasilApiConnector
from src.main import app
from src.models.apartment import Apartment
from src.models.buyer import LinkStatus
from src.models.farmer import Farmer
from src.models.interest import Interest
from src.models.user import User
from tests.support.brasilapi_answers import PAULISTA
from tests.support.fake_http import fake_client
from tests.support.isolation import meanwhile
from tests.support.seed import add_interest, add_product, add_resident, add_user

CPF_DIGITS = "52998224725"
FARMER = {
    "cpf": "529.982.247-25",
    "cellphone": "(11) 94464-4502",
    "farm_name": "Sítio Boa Vista",
    "zip_code": "01310-200",
}


def answer_cep(response) -> list[httpx.Request]:
    client, requests = fake_client(response)

    def fake_brasilapi() -> BrasilApiConnector:
        return BrasilApiConnector(client)

    app.dependency_overrides[get_brasilapi_connector] = fake_brasilapi
    return requests


def test_profile_created_meanwhile_by_another_request_returns_409(
    client: TestClient,
    session: Session,
    ana: User,
    building: Apartment,
):
    def create_buyer_during_the_cep_lookup(request: httpx.Request) -> httpx.Response:
        add_resident(session, building, ana)
        return httpx.Response(200, json=PAULISTA)

    answer_cep(create_buyer_during_the_cep_lookup)

    response = client.post("/api/profiles/farmer", json=FARMER)

    assert response.status_code == status.HTTP_409_CONFLICT
    assert client.get("/api/profiles/me").json()["profile_type"] == "buyer"


def test_cpf_saved_meanwhile_by_another_account_returns_409(
    client: TestClient, session: Session, ana: User
):
    def save_the_same_cpf_during_the_cep_lookup(request: httpx.Request) -> httpx.Response:
        add_user(session, "bia@example.com", cpf=CPF_DIGITS)
        return httpx.Response(200, json=PAULISTA)

    answer_cep(save_the_same_cpf_during_the_cep_lookup)

    response = client.post("/api/profiles/farmer", json=FARMER)

    assert response.status_code == status.HTTP_409_CONFLICT
    assert response.json()["detail"] == "CPF já cadastrado"
    session.refresh(ana)
    assert ana.cpf is None


def test_interest_saved_meanwhile_by_another_request_returns_409(
    client: TestClient, session: Session, ana: User, building: Apartment, joao: Farmer
):
    lettuce = add_product(session, joao)
    resident = add_resident(session, building, ana, link_status=LinkStatus.APROVADO)
    body = {"product_public_id": str(lettuce.public_id), "quantity": 2}

    def save_the_same_interest(other: Session) -> None:
        add_interest(other, resident, lettuce)

    # a busca do repetido já passou, e o outro pedido grava antes deste
    with meanwhile("INSERT INTO interests", save_the_same_interest) as ran:
        response = client.post("/api/interests", json=body)

    assert ran
    assert response.status_code == status.HTTP_409_CONFLICT
    assert response.json()["detail"] == "Interesse nesse produto já registrado"
    assert [row.quantity for row in session.exec(select(Interest)).all()] == [1]


def test_email_saved_meanwhile_counts_as_already_registered(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    async def authorize_access_token(_request) -> dict:
        return {"userinfo": {"email": "caio@example.com", "email_verified": True}}

    def saving(email: str):
        return lambda other: add_user(other, email)

    body = {"name": "Bia Lima", "email": "bia@example.com", "password": "SenhaDaBia1"}
    monkeypatch.setattr(oauth.google, "authorize_access_token", authorize_access_token)

    # a busca do e-mail já passou, e o outro pedido grava a conta antes deste
    with meanwhile("INSERT INTO users", saving("bia@example.com")) as signed_up_meanwhile:
        signed_up = client.post("/api/auth/register", json=body)
    with meanwhile("INSERT INTO users", saving("caio@example.com")) as entered_meanwhile:
        entered = client.get("/api/auth/callback/google", follow_redirects=False)

    assert signed_up_meanwhile
    assert entered_meanwhile
    assert signed_up.status_code == status.HTTP_400_BAD_REQUEST
    assert signed_up.json()["detail"] == "E-mail já cadastrado"
    assert entered.status_code == status.HTTP_307_TEMPORARY_REDIRECT
    assert entered.headers["location"] == "http://localhost:5173"
    assert client.get("/api/auth/me").json()["email"] == "caio@example.com"
