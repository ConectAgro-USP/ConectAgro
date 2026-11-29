import re
from collections import Counter
from typing import Literal

import httpx

from tests.support.brasilapi_answers import NOT_FOUND as CEP_NOT_FOUND
from tests.support.places import Point

NOT_TAX_ID_CHARACTER = re.compile(r"[^A-Za-z0-9]")
CNPJ_NOT_FOUND = {"code": 404, "message": "tax id not registered at revenue service"}


class FakeBrasilApi:
    def __init__(self) -> None:
        self._points: dict[str, Point | None] = {}
        self._failures: dict[str, str] = {}
        self._requests: Counter[str] = Counter()

    def add(self, cep: str, point: Point | None) -> str:
        digits = _digits(cep)
        self._points[digits] = point
        return digits

    def fail(self, cep: str, kind: Literal["not_found", "timeout"]) -> str:
        digits = _digits(cep)
        self._failures[digits] = kind
        return digits

    def requests_for(self, cep: str) -> int:
        return self._requests[_digits(cep)]

    def handle(self, request: httpx.Request) -> httpx.Response:
        cep = request.url.path.rsplit("/", 1)[-1]
        self._requests[cep] += 1
        failure = self._failures.get(cep)
        if failure == "timeout":
            raise httpx.ReadTimeout("timed out", request=request)
        if failure is not None or cep not in self._points:
            # o conector lê o corpo de todo 4xx, sem JSON a resposta vira 503
            return httpx.Response(404, json=CEP_NOT_FOUND)
        return httpx.Response(200, json=_address(cep, self._points[cep]))


class FakeCnpja:
    def __init__(self) -> None:
        self._companies: dict[str, dict] = {}
        self._failures: set[str] = set()
        self._requests: Counter[str] = Counter()

    def add(self, cnpj: str, alias: str, *, status: str = "Ativa") -> str:
        tax_id = _tax_id(cnpj)
        self._companies[tax_id] = {
            "alias": alias,
            "company": {"name": f"Condomínio {alias}"},
            "status": {"text": status},
            "address": {
                "street": "Avenida Paulista",
                "number": "1000",
                "district": "Bela Vista",
                "city": "São Paulo",
                "zip": "01310200",
            },
        }
        return tax_id

    def fail(self, cnpj: str, kind: Literal["not_found"]) -> str:
        tax_id = _tax_id(cnpj)
        self._failures.add(tax_id)
        return tax_id

    def requests_for(self, cnpj: str) -> int:
        return self._requests[_tax_id(cnpj)]

    def handle(self, request: httpx.Request) -> httpx.Response:
        tax_id = request.url.path.rsplit("/", 1)[-1]
        self._requests[tax_id] += 1
        if tax_id in self._failures or tax_id not in self._companies:
            return httpx.Response(404, json=CNPJ_NOT_FOUND)
        return httpx.Response(200, json=self._companies[tax_id])


def _address(cep: str, point: Point | None) -> dict:
    # as coordenadas vão como texto, como a BrasilAPI manda
    coordinates = {}
    if point is not None:
        coordinates = {"latitude": str(point[0]), "longitude": str(point[1])}
    return {
        "cep": cep,
        "state": "SP",
        "city": "São Paulo",
        "neighborhood": "Centro",
        "street": "Rua Um",
        "location": {"type": "Point", "coordinates": coordinates},
    }


def _digits(cep: str) -> str:
    return re.sub(r"\D", "", cep)


def _tax_id(cnpj: str) -> str:
    return NOT_TAX_ID_CHARACTER.sub("", cnpj).upper()
