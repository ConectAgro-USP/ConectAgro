import re
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from fastapi.routing import APIRoute

from src.main import app
from tests.support.shop import catalog_ids

ACAI = "Açaí 100% puro"
NAMES = [
    ACAI,
    *(
        "Alface Couve Rúcula Agrião Cenoura Beterraba Tomate Pepino Abobrinha Berinjela "
        "Brócolis Espinafre Salsa Cebolinha Manjericão Hortelã Mandioca Batata Milho Chuchu"
    ).split(),
]
# Nina publica os de posição par, e Otto os de posição ímpar
SHORT_NAMES = ("Nina A.", "Otto B.")
OPEN_ROUTES = {
    ("GET", "/api/health"),
    ("POST", "/api/auth/register"),
    ("POST", "/api/auth/login"),
    ("POST", "/api/auth/logout"),
    ("GET", "/api/auth/login/google"),
    ("GET", "/api/auth/callback/google"),
    ("GET", "/api/products"),
    ("GET", "/api/products/{public_id}"),
    ("GET", "/api/products/{public_id}/picture"),
    ("GET", "/api/profiles/pictures/{public_id}"),
    ("GET", "/api/farmers/{public_id}/reviews"),
}


@pytest.fixture(scope="module")
def visitor(world):
    return world.visitor()


@pytest.fixture(scope="module")
def nina(world):
    return world.farmer("Nina Alves")


@pytest.fixture(scope="module")
def otto(world):
    return world.farmer("Otto Brandão")


@pytest.fixture(scope="module", autouse=True)
def catalog(world, nina, otto) -> list[dict]:
    # o preço cai a cada produto, e o sort pelo menor preço inverte a ordem
    sellers = (nina, otto)
    # o Açaí tem o estoque 1, o menor à venda, e os outros têm 10
    return [
        world.product(sellers[index % 2], name=name, price=f"{21 - index}.50", quantity=stock)
        for index, (name, stock) in enumerate(zip(NAMES, [1, *[10] * 20], strict=True))
    ]


def test_visitor_sees_the_public_catalog(visitor, catalog):
    sellers = {product["name"]: SHORT_NAMES[index % 2] for index, product in enumerate(catalog)}

    response = visitor.get("/api/products")

    assert response.status_code == 200
    items = response.json()["items"]
    assert len(items) == 20
    for item in items:
        assert item["farmer_short_name"] == sellers[item["name"]]
        assert "unit_locked" not in item


@pytest.mark.parametrize("q", ["ACAI", "%"], ids=["accents-and-case", "percent-sign"])
def test_search_ignores_accents_and_case(visitor, q):
    response = visitor.get("/api/products", params={"q": q})

    assert response.status_code == 200
    assert [item["name"] for item in response.json()["items"]] == [ACAI]


def test_cheapest_products_come_first(visitor, catalog):
    cheapest = sorted(Decimal(product["price"]) for product in catalog)[:20]

    response = visitor.get("/api/products", params={"sort": "lowest_price"})

    assert response.status_code == 200
    assert [Decimal(item["price"]) for item in response.json()["items"]] == cheapest


@pytest.mark.parametrize(
    ("min_quantity", "status_code", "expected"),
    [(0, 422, "Informe um valor maior ou igual a 1"), (1, 200, 21), (10, 200, 20)],
    ids=["zero", "one", "equal-to-the-stock"],
)
def test_minimum_quantity_filter_limits(visitor, min_quantity, status_code, expected):
    response = visitor.get("/api/products", params={"min_quantity": min_quantity})

    assert response.status_code == status_code
    if status_code == 422:
        assert response.json()["detail"][0]["msg"] == expected
    else:
        assert response.json()["total"] == expected


def test_catalog_pages_hold_twenty_products(visitor):
    pages = [visitor.get("/api/products", params={"page": page}) for page in (1, 2, 3)]

    assert [response.status_code for response in pages] == [200, 200, 200]
    assert [len(response.json()["items"]) for response in pages] == [20, 1, 0]
    for response in pages:
        assert response.json()["total"] == 21
        assert response.json()["total_pages"] == 2


def test_product_and_reviews_are_open(visitor, catalog):
    product = catalog[0]

    detail = visitor.get(f"/api/products/{product['public_id']}")
    reviews = visitor.get(f"/api/farmers/{product['farmer_public_id']}/reviews")
    unknown = visitor.get(f"/api/farmers/{uuid4()}/reviews")

    assert detail.status_code == 200
    assert detail.json()["name"] == ACAI
    assert detail.json()["farmer"]["public_id"] == product["farmer_public_id"]
    assert reviews.status_code == 200
    assert reviews.json()["average_rating"] is None
    assert unknown.status_code == 404
    assert unknown.json()["detail"] == "Agricultor não encontrado"
    for farmer in {item["farmer_public_id"] for item in catalog} | {str(UUID(int=0))}:
        own = {item["public_id"] for item in catalog if item["farmer_public_id"] == farmer}
        assert set(catalog_ids(visitor, farmer_public_id=farmer)) == own


def test_every_other_route_asks_for_login(visitor):
    routes = {
        (method, route.path)
        for route in app.routes
        if isinstance(route, APIRoute)
        for method in route.methods
    }
    assert OPEN_ROUTES <= routes

    not_asking_for_login = {}
    for method, path in sorted(routes - OPEN_ROUTES):
        url = re.sub(r"\{[^}]+\}", lambda _match: str(uuid4()), path)
        response = visitor.client.request(method, url, json={})
        if response.status_code != 401 or response.json() != {"detail": "Não autenticado"}:
            not_asking_for_login[(method, path)] = (response.status_code, response.text)
    assert not_asking_for_login == {}
