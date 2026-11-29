from collections.abc import Callable
from datetime import UTC, datetime, time, timedelta
from uuid import UUID

import httpx
from sqlmodel import func, select

from src.models.product import BUSINESS_TZ, Product
from tests.support.actors import Actor
from tests.support.clock import today, travel
from tests.support.world import World


def paused(world: World, farmer: Actor) -> dict:
    return world.product(farmer, name="Pausado", is_available=False)


def without_stock(world: World, farmer: Actor) -> dict:
    return world.product(farmer, name="Sem estoque", quantity=0, expiration_date=today())


def expired(world: World, farmer: Actor, **fields) -> dict:
    two_days_ago = datetime.combine(today() - timedelta(days=2), time(12), tzinfo=BUSINESS_TZ)
    with travel(two_days_ago):
        return world.product(farmer, **{"name": "Vencido", "expiration_date": today(), **fields})


def ago[T](minutes: int, request: Callable[..., T], *args, **kwargs) -> T:
    with travel(datetime.now(UTC) - timedelta(minutes=minutes)):
        return request(*args, **kwargs)


def line(product: dict, price: str = "2.50", *, quantity: int = 1, **fields) -> dict:
    return {
        "product_public_id": product["public_id"],
        "quantity": quantity,
        "unit_price": price,
        **fields,
    }


def buy(manager: Actor, *items: dict, days: int = 0) -> httpx.Response:
    delivery = today() + timedelta(days=days)
    body = {"expected_delivery_date": delivery.isoformat(), "items": list(items)}
    return manager.post("/api/purchases", json=body)


def bought(manager: Actor, *items: dict, days: int = 0) -> str:
    response = buy(manager, *items, days=days)
    assert response.status_code == 201, response.text
    return response.json()["public_id"]


def purchase_of(actor: Actor, public_id: str) -> dict:
    response = actor.get(f"/api/purchases/{public_id}")
    assert response.status_code == 200, response.text
    return response.json()


def close_part(farmer: Actor, public_id: str, status: str) -> httpx.Response:
    return farmer.patch(f"/api/purchases/{public_id}/parts/me/status", json={"status": status})


def delivered(farmer: Actor, public_id: str) -> str:
    response = close_part(farmer, public_id, "ENTREGUE")
    assert response.status_code == 200, response.text
    return public_id


def want(resident: Actor, product: dict, quantity: int = 3, **fields) -> httpx.Response:
    body = {"product_public_id": product["public_id"], "quantity": quantity, **fields}
    return resident.post("/api/interests", json=body)


def interests_of(resident: Actor) -> list[dict]:
    response = resident.get("/api/interests/me")
    assert response.status_code == 200, response.text
    return response.json()["items"]


def needs_of(manager: Actor) -> list[tuple[str, int, int]]:
    response = manager.get("/api/apartments/me/needs")
    assert response.status_code == 200, response.text
    return [
        (need["product"]["public_id"], need["total_quantity"], need["interested_buyers_count"])
        for need in response.json()["items"]
    ]


def catalog_ids(actor: Actor, **params) -> list[str]:
    response = actor.get("/api/products", params=params)
    assert response.status_code == 200, response.text
    return [item["public_id"] for item in response.json()["items"]]


def catalog_ratings(actor: Actor, **params) -> list[tuple[str, float | None, int]]:
    response = actor.get("/api/products", params=params)
    assert response.status_code == 200, response.text
    return [
        (item["public_id"], item["farmer_average_rating"], item["farmer_reviews_count"])
        for item in response.json()["items"]
    ]


def farmers_of(actor: Actor, **params) -> list[dict]:
    response = actor.get("/api/farmers", params=params)
    assert response.status_code == 200, response.text
    return response.json()["items"]


def distances(response: httpx.Response) -> list[float | None]:
    assert response.status_code == 200, response.text
    return [item["distance_km"] for item in response.json()["items"]]


def distances_of(actor: Actor, **params) -> list[float | None]:
    return distances(actor.get("/api/farmers", params=params))


def review(author: Actor, purchase: str, product: dict, rating: int) -> None:
    url = f"/api/purchases/{purchase}/farmers/{product['farmer_public_id']}/reviews"
    response = author.post(url, json={"rating": rating})
    assert response.status_code == 201, response.text


def reviewable(author: Actor) -> list[tuple[str, list[str]]]:
    response = author.get("/api/purchases/reviewable")
    assert response.status_code == 200, response.text
    items = response.json()["items"]
    return [(item["purchase_public_id"], item["product_names"]) for item in items]


def review_of(author: Actor) -> dict:
    response = author.get("/api/reviews/me")
    assert response.status_code == 200, response.text
    (review,) = response.json()["items"]
    return review


def stock_of(world: World, product: dict) -> int:
    with world.session() as db:
        public_id = UUID(product["public_id"])
        return db.exec(select(Product.quantity).where(Product.public_id == public_id)).one()


def count_rows(world: World, *models: type) -> list[int]:
    with world.session() as db:
        return [db.exec(select(func.count()).select_from(model)).one() for model in models]
