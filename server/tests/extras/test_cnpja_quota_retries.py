# X2, a cota pequena da CNPJá era gasta duas vezes
import time

import httpx
import pytest
from fastapi.testclient import TestClient

from src.api.deps import get_cnpja_connector
from src.connectors.cnpja import CnpjaConnector
from src.connectors.exceptions import ExternalServiceError, RateLimitedError
from src.connectors.http import get_json
from src.main import app
from src.models.apartment import Apartment
from src.models.user import User
from tests.support.cnpja_answers import BANCO_DO_BRASIL, RATE_LIMITED
from tests.support.fake_http import fake_client
from tests.support.fakes import FakeBrasilApi
from tests.support.seed import login

URL = "https://api.exemplo/recurso"


@pytest.fixture(autouse=True)
def waits(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    slept: list[float] = []
    monkeypatch.setattr(time, "sleep", slept.append)
    return slept


def answers(*responses):
    pending = list(responses)

    def handler(request: httpx.Request) -> httpx.Response:
        response = pending.pop(0)
        if isinstance(response, Exception):
            raise response
        return response

    return handler


def test_get_json_gives_up_after_two_timeouts(waits: list[float]):
    client, requests = fake_client(httpx.ReadTimeout("demorou"))

    with pytest.raises(ExternalServiceError) as caught:
        get_json(client, URL, timeout=5.0)

    assert isinstance(caught.value.__cause__, httpx.ReadTimeout)
    assert len(requests) == 2


def test_cnpja_tries_again_after_a_5xx():
    client, requests = fake_client(
        answers(httpx.Response(500, json={}), httpx.Response(200, json=BANCO_DO_BRASIL))
    )

    company = CnpjaConnector(client).get_company("00000000000191")

    assert company.registration_status == "Ativa"
    assert len(requests) == 2


@pytest.mark.parametrize(
    "response, error",
    [(httpx.Response(429, json=RATE_LIMITED), RateLimitedError)],
    ids=["cota"],
)
def test_cnpja_does_not_spend_the_quota_again_on_client_errors(response, error):
    client, requests = fake_client(response)
    connector = CnpjaConnector(client)

    with pytest.raises(error):
        connector.get_company("00000000000191")

    assert len(requests) == 1


def test_unchanged_zip_code_and_tax_id_are_not_looked_up_again(
    client: TestClient, manager: User, building: Apartment, brasilapi: FakeBrasilApi
):
    # a cota da CNPJá acabou, e a BrasilAPI falsa não conhece o CEP
    companies, requests = fake_client(httpx.Response(429, json=RATE_LIMITED))
    app.dependency_overrides[get_cnpja_connector] = lambda: CnpjaConnector(companies)
    login(client, manager)
    # como a web, que manda o CEP e o CNPJ do perfil a cada salvamento
    saved = {"zip_code": building.zip_code, "building_cnpj": building.building_cnpj}

    response = client.patch("/api/profiles/me", json={"name": "Ana Lima", **saved})

    assert response.status_code == 200
    assert response.json()["name"] == "Ana Lima"
    assert requests == []
    assert brasilapi.requests_for(building.zip_code) == 0
