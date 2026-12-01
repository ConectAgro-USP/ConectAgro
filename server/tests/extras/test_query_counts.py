# X7, uma consulta por item deixava as listas lentas
from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlmodel import Session

from src.models.apartment import Apartment
from src.models.farmer import Farmer
from src.models.product import Product
from tests.support.seed import (
    ITAU_CNPJ,
    add_building,
    add_farmer,
    add_product,
    add_purchase,
    add_user,
    login,
)

SALES_URL = "/api/farmers/me/sales"


@contextmanager
def counted_queries(session: Session) -> Iterator[list[str]]:
    queries: list[str] = []

    def record(conn, cursor, statement, parameters, context, executemany):
        queries.append(statement)

    engine = session.get_bind()
    event.listen(engine, "before_cursor_execute", record)
    try:
        yield queries
    finally:
        event.remove(engine, "before_cursor_execute", record)


@pytest.fixture
def lettuce(session: Session, joao: Farmer) -> Product:
    return add_product(session, joao, name="Alface")


@pytest.mark.usefixtures("ana")
def test_catalog_queries_do_not_grow_with_the_number_of_products(
    client: TestClient, session: Session
):
    def add_farmer_with_product(number: int) -> None:
        user = add_user(session, f"agricultor{number}@example.com", name=f"Agricultor {number}")
        add_product(session, add_farmer(session, user))

    add_farmer_with_product(0)
    with counted_queries(session) as one_product:
        client.get("/api/products")
    for number in range(1, 6):
        add_farmer_with_product(number)
    with counted_queries(session) as six_products:
        response = client.get("/api/products")

    assert len(response.json()["items"]) == 6
    assert len(six_products) == len(one_product)


def test_sales_load_the_contacts_without_one_query_per_sale(
    client: TestClient, session: Session, building: Apartment, joao: Farmer, lettuce: Product
):
    add_purchase(session, building, (lettuce, 1))
    login(client, joao.user)
    with counted_queries(session) as one_sale:
        client.get(SALES_URL)
    for number, cnpj in enumerate([ITAU_CNPJ, "11222333000181"]):
        other_manager = add_user(session, f"sindico{number}@example.com")
        other = add_building(session, other_manager, name=f"Edifício {number}", cnpj=cnpj)
        add_purchase(session, other, (lettuce, 1))

    with counted_queries(session) as three_sales:
        body = client.get(SALES_URL).json()

    assert len(body["items"]) == 3
    assert len(three_sales) == len(one_sale)
