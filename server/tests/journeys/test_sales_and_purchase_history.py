from datetime import UTC, datetime, time, timedelta

import pytest

from tests.support.clock import travel
from tests.support.shop import bought, close_part, delivered, line


def sales(julia, **params) -> dict:
    response = julia.get("/api/farmers/me/sales", params=params)
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture(scope="module")
def julia(world):
    return world.farmer("Júlia Ramos")


@pytest.fixture(scope="module")
def mauro(world, julia):
    # a Júlia nasce antes, e B15-06 falha se a busca da parte aceitar id menor
    return world.farmer("Mauro Pinto")


@pytest.fixture(scope="module")
def kleber(world):
    return world.manager("Kleber Souza", building_name="Edifício Carvalho")


@pytest.fixture(scope="module")
def lia(world):
    actor, response = world.google_account({"email": "lia@example.com", "email_verified": True})
    assert response.status_code == 307
    return world.manager(actor, building_name="Edifício Cedro")


@pytest.fixture(scope="module")
def lettuce(world, julia):
    return world.product(julia, name="Alface", price="10.00", quantity=50)


@pytest.fixture(scope="module")
def tomato(world, mauro, lettuce):
    # depois do alface, para a parte da Júlia vir antes da do Mauro
    return world.product(mauro, name="Tomate", price="20.00", quantity=50)


@pytest.fixture(scope="module")
def prepared(kleber, lia, lettuce):
    ids = {}
    for name, buyer, units, days in [("K1", kleber, 2, 1), ("L1", lia, 2, 5), ("L2", lia, 1, 0)]:
        ids[name] = bought(buyer, line(lettuce, "10.00", quantity=units), days=days)
    for name in ("L1", "L2"):
        cancelled = lia.post(f"/api/purchases/{ids[name]}/cancel")
        assert cancelled.status_code == 200, cancelled.text
    return ids


@pytest.fixture(scope="module")
def late_purchase(kleber, lettuce):
    day = datetime.now(UTC).date() - timedelta(days=3)
    with travel(datetime.combine(day, time(2), tzinfo=UTC)):
        public_id = bought(kleber, line(lettuce, "10.00"))
    # às 2h UTC ainda é o dia anterior em Brasília
    return {"public_id": public_id, "brasilia_day": day - timedelta(days=1)}


def test_sale_shows_where_to_deliver(julia, kleber, lettuce, prepared):
    items = sales(julia)["items"]
    sale = next(item for item in items if item["purchase_public_id"] == prepared["K1"])

    building = kleber.profile()["apartment"]
    assert sorted(item["purchase_public_id"] for item in items) == sorted(prepared.values())
    assert sale["apartment_public_id"] == building["public_id"]
    assert sale["building_name"] == "Edifício Carvalho"
    assert sale["delivery_address"] == "Avenida Paulista, 1000 - Bela Vista, São Paulo"
    assert sale["delivery_zip_code"] == building["zip_code"]
    assert sale["manager_name"] == "Kleber Souza"
    assert sale["manager_cellphone"] == kleber.profile()["cellphone"]
    [item] = sale["purchase_products"]
    assert (item["product_public_id"], item["product_unit"]) == (lettuce["public_id"], "kg")


def test_manager_email_is_never_shown_as_name(julia, prepared):
    sale = next(i for i in sales(julia)["items"] if i["purchase_public_id"] == prepared["L1"])

    assert sale["building_name"] == "Edifício Cedro"
    assert sale["manager_name"] == ""


@pytest.mark.parametrize(
    ("params", "expected"),
    [({"status": "EM PROGRESSO"}, ["K1"]), ({"sort": "delivery"}, ["L2", "K1", "L1"])],
    ids=["open-parts", "nearest-delivery"],
)
def test_sales_are_filtered_and_sorted(julia, prepared, params, expected):
    items = sales(julia, **params)["items"]

    assert [item["purchase_public_id"] for item in items] == [prepared[name] for name in expected]


@pytest.mark.parametrize(
    ("param", "inside", "outside"),
    [("date_to", 0, -1), ("date_from", 0, 1)],
    ids=["until-the-day-before", "from-the-day-after"],
)
def test_period_follows_the_day_in_brasilia(julia, late_purchase, param, inside, outside):
    def listed(offset: int) -> bool:
        bound = late_purchase["brasilia_day"] + timedelta(days=offset)
        items = sales(julia, **{param: bound.isoformat()})["items"]
        return late_purchase["public_id"] in [i["purchase_public_id"] for i in items]

    assert listed(inside)
    assert not listed(outside)


@pytest.mark.usefixtures("late_purchase")
def test_totals_move_from_expected_to_delivered(julia, prepared):
    before = sales(julia)
    delivered(julia, prepared["K1"])
    after, filtered = sales(julia), sales(julia, status="ENTREGUE")

    assert (before["expected_total"], before["realized_total"]) == ("30.00", "0.00")
    for history in (after, filtered):
        assert (history["expected_total"], history["realized_total"]) == ("10.00", "20.00")


def test_building_history_leaves_cancelled_parts_out(kleber, mauro, lettuce, tomato):
    public_id = bought(kleber, line(lettuce, "10.00"), line(tomato, "20.00"))
    cancelled = close_part(mauro, public_id, "CANCELADA")
    assert cancelled.status_code == 200, cancelled.text
    response = kleber.get("/api/apartments/me/purchases")

    assert response.status_code == 200
    purchase = next(item for item in response.json()["items"] if item["public_id"] == public_id)
    assert purchase["total"] == "10.00"
    assert [f["name"] for f in response.json()["counterparts"]] == ["Júlia R.", "Mauro P."]


@pytest.mark.parametrize(
    ("sizes", "status_code"),
    [([0], 422), ([1, 100], 200), ([101], 422)],
    ids=["zero", "one-and-a-hundred", "a-hundred-and-one"],
)
def test_page_size_limits(julia, sizes, status_code):
    for page_size in sizes:
        response = julia.get("/api/farmers/me/sales", params={"page_size": page_size})
        assert response.status_code == status_code, page_size
