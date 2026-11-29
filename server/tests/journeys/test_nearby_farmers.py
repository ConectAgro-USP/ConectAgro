from datetime import datetime, time, timedelta
from types import SimpleNamespace

import pytest

from src.models.product import BUSINESS_TZ
from tests.support.clock import today, travel
from tests.support.places import km_away
from tests.support.shop import bought, delivered, distances_of, farmers_of, line, review


@pytest.fixture(scope="module")
def rosa(world):
    return world.manager("Rosa Campos", building_name="Edifício Roseira")


@pytest.fixture(scope="module")
def saulo(world, rosa):
    return world.resident("Saulo Matos", rosa)


@pytest.fixture(scope="module")
def tania(world):
    # a 1,234 km, que a API mostra com duas casas
    return world.farmer("Tânia Alves", point=km_away(1.234))


@pytest.fixture(scope="module")
def ulisses(world):
    return world.farmer("Ulisses Costa", point=km_away(4.9))


@pytest.fixture(scope="module")
def vera(world):
    return world.farmer("Vera Nunes", point=km_away(5.0))


@pytest.fixture(scope="module")
def wagner(world):
    return world.farmer("Wagner Rocha", point=km_away(5.1))


@pytest.fixture(scope="module")
def xenia(world):
    return world.farmer("Xênia Prado", point=km_away(5.0))


@pytest.fixture(scope="module", autouse=True)
def stock(world, rosa, saulo, tania, ulisses, vera, wagner) -> SimpleNamespace:
    return SimpleNamespace(
        lettuce=world.product(tania, name="Alface", quantity=5),
        cherry_tomato=world.product(tania, name="Tomate cereja"),
        purple_lettuce=world.product(ulisses, name="Alface roxa"),
        paused_tomato=world.product(ulisses, name="Tomate", is_available=False),
        tomato=world.product(vera, name="Tomate"),
    )


def test_farmers_are_listed_with_the_distance(rosa, saulo):
    for actor in (rosa, saulo):
        rows = [
            (item["distance_km"], item["available_products_count"], item["reviews_count"])
            for item in farmers_of(actor)
        ]
        assert rows == [(1.23, 2, 0), (4.9, 1, 0), (5.0, 1, 0), (5.1, 0, 0)]


def test_radius_includes_its_border(world, rosa):
    assert distances_of(rosa, max_distance_km=5) == [1.23, 4.9, 5.0]
    # a busca usa as coordenadas salvas, sem consultar a BrasilAPI de novo
    assert world.brasilapi.requests_for(rosa.profile()["apartment"]["zip_code"]) == 1


def test_radius_must_be_a_known_option(rosa):
    response = rosa.get("/api/farmers", params={"max_distance_km": 7})

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == "Escolha uma destas opções: 5, 10 ou 15"


def test_search_by_name_and_products(rosa):
    by_name = distances_of(rosa, name="tania", products=["alface"])
    by_product = distances_of(rosa, name="sitio", products=["alface"])
    by_both = distances_of(rosa, name="sitio", products=["alface", "tomate"])

    assert by_name == by_both == [1.23]
    assert by_product == [1.23, 4.9]
    # o % não é curinga, e nenhum produto tem esse sinal
    assert distances_of(rosa, products=["%"]) == []


@pytest.mark.parametrize(
    ("terms", "status_code", "message"),
    [(10, 200, None), (11, 422, "Envie no máximo 10 itens")],
    ids=["ten-terms", "eleven-terms"],
)
def test_product_terms_limit(rosa, terms, status_code, message):
    response = rosa.get("/api/farmers", params={"products": ["alface"] * terms})

    assert response.status_code == status_code
    if status_code == 422:
        assert response.json()["detail"][0]["msg"] == message


def test_late_delivery_lowers_the_on_time_rate(
    world, rosa, tania, ulisses, vera, wagner, stock, story
):
    pumpkin = world.product(wagner, name="Abóbora")
    # às 22h em Brasília já é o dia seguinte em UTC
    night = datetime.combine(today() - timedelta(days=4), time(22), tzinfo=BUSINESS_TZ)
    with travel(night):
        late = [bought(rosa, line(item)) for item in (stock.lettuce, stock.purple_lettuce, pumpkin)]
        story.vera = delivered(vera, bought(rosa, line(stock.tomato)))
    for farmer, purchase in zip((tania, ulisses, wagner), late, strict=True):
        delivered(farmer, purchase)
    story.tania = late[0]
    purple = line(stock.purple_lettuce)
    # a compra de amanhã, entregue hoje, chega antes do prazo
    story.ulisses = [delivered(ulisses, bought(rosa, purple, days=days)) for days in (0, 1)]
    delivered(wagner, bought(rosa, line(pumpkin)))
    # a compra em andamento não conta como entrega
    bought(rosa, line(stock.tomato))

    rates = {item["distance_km"]: item["on_time_delivery_percentage"] for item in farmers_of(rosa)}
    assert rates == {1.23: 0.0, 4.9: 66.7, 5.0: 100.0, 5.1: 50.0}


def test_closest_farmers_come_first(rosa):
    assert distances_of(rosa, sort="distance") == [1.23, 4.9, 5.0, 5.1]
    assert distances_of(rosa) == [5.0, 4.9, 5.1, 1.23]


def test_best_rated_farmers_come_first(world, rosa, saulo, xenia, stock, story):
    # a Xênia fica no ponto da Vera, com a mesma nota e a mesma taxa
    salad = world.product(xenia, name="Rúcula")
    picked = delivered(xenia, bought(rosa, line(salad)))
    first, second = story.ulisses
    for author, purchase, product, rating in [
        (rosa, first, stock.purple_lettuce, 5),
        (saulo, first, stock.purple_lettuce, 5),
        (rosa, second, stock.purple_lettuce, 4),
        (rosa, picked, salad, 3),
        (saulo, picked, salad, 3),
        (rosa, story.vera, stock.tomato, 3),
        (rosa, story.tania, stock.lettuce, 1),
    ]:
        review(author, purchase, product, rating)

    ranked = [(i["distance_km"], i["average_rating"], i["reviews_count"]) for i in farmers_of(rosa)]
    assert ranked == [(4.9, 4.67, 3), (5.0, 3.0, 2), (5.0, 3.0, 1), (1.23, 1.0, 1), (5.1, None, 0)]
