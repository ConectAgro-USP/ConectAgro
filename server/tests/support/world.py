import itertools
from contextlib import ExitStack
from datetime import date, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlmodel import Session

from src.auth.oauth import oauth
from src.main import app
from tests.support.actors import Actor
from tests.support.clock import today
from tests.support.data import cnpj, cpf, email
from tests.support.fakes import FakeBrasilApi, FakeCnpja
from tests.support.places import BUILDING_POINT, Point


class World:
    def __init__(self, engine: Engine, brasilapi: FakeBrasilApi, cnpja: FakeCnpja) -> None:
        self.engine = engine
        self.brasilapi = brasilapi
        self.cnpja = cnpja
        self._serial = itertools.count(1)
        self._clients = ExitStack()

    def session(self) -> Session:
        return Session(self.engine)

    def visitor(self) -> Actor:
        return Actor("Visitante", None, None, self._client())

    def account(self, name: str, *, email_address: str | None = None) -> Actor:
        n = next(self._serial)
        address = email_address or email(f"{name} {n}")
        actor = Actor(name, address, f"Senha{n:05d}", self._client())
        credentials = {"email": actor.email, "password": actor.password}
        response = actor.post("/api/auth/register", json={"name": name, **credentials})
        assert response.status_code == 201, response.text
        response = actor.post("/api/auth/login", json=credentials)
        assert response.status_code == 200, response.text
        return actor

    def google_account(self, userinfo: dict) -> tuple[Actor, httpx.Response]:
        async def authorize_access_token(_request) -> dict:
            return {"userinfo": userinfo}

        actor = Actor(userinfo.get("name") or "", userinfo.get("email"), None, self._client())
        with pytest.MonkeyPatch.context() as patch:
            patch.setattr(oauth.google, "authorize_access_token", authorize_access_token)
            response = actor.get("/api/auth/callback/google", follow_redirects=False)
        return actor, response

    def farmer(self, who: str | Actor, *, point: Point = BUILDING_POINT) -> Actor:
        actor = self._actor(who)
        n = next(self._serial)
        body = {
            **_documents(n),
            "farm_name": f"Sítio {actor.name}",
            "zip_code": self.brasilapi.add(f"{n:08d}", point),
        }
        response = actor.post("/api/profiles/farmer", json=body)
        assert response.status_code == 201, response.text
        return actor

    def manager(
        self, who: str | Actor, *, building_name: str, point: Point = BUILDING_POINT
    ) -> Actor:
        actor = self._actor(who)
        n = next(self._serial)
        body = {
            **_documents(n),
            "building_cnpj": self.cnpja.add(cnpj(n), building_name),
            "zip_code": self.brasilapi.add(f"{n:08d}", point),
        }
        response = actor.post("/api/profiles/apartment", json=body)
        assert response.status_code == 201, response.text
        return actor

    def resident(
        self, who: str | Actor, manager: Actor, *, unit: str = "42", approve: bool = True
    ) -> Actor:
        actor = self._actor(who)
        building = manager.profile()["apartment"]["public_id"]
        body = {**_documents(next(self._serial)), "apartment_public_id": building, "unit": unit}
        response = actor.post("/api/profiles/buyer", json=body)
        assert response.status_code == 201, response.text
        if approve:
            resident_id = response.json()["buyer"]["public_id"]
            response = manager.post(f"/api/apartments/me/buyers/{resident_id}/approve")
            assert response.status_code == 200, response.text
        return actor

    def product(self, farmer: Actor, **fields) -> dict:
        body = {
            "name": "Alface",
            "quantity": 10,
            "price": "2.50",
            "expiration_date": today() + timedelta(days=30),
            **fields,
        }
        payload = {key: _plain(value) for key, value in body.items()}
        response = farmer.post("/api/products", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    def close(self) -> None:
        self._clients.close()

    def _actor(self, who: str | Actor) -> Actor:
        # um ator que já existe, como a conta do Google, também ganha perfil
        return who if isinstance(who, Actor) else self.account(who)

    def _client(self) -> TestClient:
        # dentro do with, o cliente usa uma thread só em vez de uma por pedido
        return self._clients.enter_context(TestClient(app))


def _documents(n: int) -> dict:
    return {"cpf": cpf(n), "cellphone": f"119{n:08d}"}


def _plain(value):
    return value.isoformat() if isinstance(value, date) else value
