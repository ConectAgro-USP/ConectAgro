# X10, cadastros antigos, sem coordenadas ou com anos de entregas, na busca
from datetime import UTC, date, datetime

from fastapi.testclient import TestClient
from sqlmodel import Session

from src.models.farmer import Farmer
from src.models.purchase import PurchaseStatus
from tests.support.fakes import FakeBrasilApi
from tests.support.places import BUILDING_POINT, km_away
from tests.support.seed import add_building, add_farmer, add_product, add_purchase, add_user, login
from tests.support.shop import distances

NOT_LOCATED = (
    "Não foi possível localizar o CEP do prédio para calcular as distâncias. "
    "O síndico deve revisar o CEP em Meu perfil"
)
DELIVERED = {"status": PurchaseStatus.ENTREGUE, "expected_delivery_date": date(2025, 3, 10)}


def located(session: Session, email: str, name: str, km: float) -> Farmer:
    latitude, longitude = km_away(km)
    user = add_user(session, email, name=name)
    return add_farmer(session, user, latitude=latitude, longitude=longitude)


def test_old_registrations_are_found_and_ranked(
    client: TestClient, session: Session, brasilapi: FakeBrasilApi
):
    manager = add_user(session, "sindico@example.com")
    # o prédio e a Ana são de antes das coordenadas
    building = add_building(session, manager)
    add_farmer(session, add_user(session, "ana@example.com", name="Ana Souza"))
    located(session, "joao@example.com", "João Lima", 1.0)
    bento = located(session, "bento@example.com", "Bento Reis", 2.0)
    pumpkin = add_product(session, bento, "Abóbora")
    # 96 entregas, 95 atrasadas e uma no prazo, dão 1,0%
    for day in [10] + [11] * 95:
        closed = datetime(2025, 3, day, 12, tzinfo=UTC)
        add_purchase(session, building, (pumpkin, 1), closed_at=closed, **DELIVERED)
    login(client, manager)

    plain = client.get("/api/farmers")
    unknown = client.get("/api/farmers", params={"max_distance_km": 5})
    brasilapi.add(building.zip_code, BUILDING_POINT)
    nearest = client.get("/api/farmers", params={"sort": "distance"})
    ranked = client.get("/api/farmers")

    assert distances(plain) == [None, None, None]
    assert (unknown.status_code, unknown.json()["detail"]) == (409, NOT_LOCATED)
    assert distances(nearest) == [1.0, 2.0, None]
    # o 1,0% no prazo vem antes de quem não entregou, e a Ana fica no fim
    assert distances(ranked) == [2.0, 1.0, None]
    # só as buscas por raio e por distância consultam o CEP, e a segunda salva
    assert brasilapi.requests_for(building.zip_code) == 2
    session.refresh(building)
    saved = building.latitude, building.longitude
    assert saved == BUILDING_POINT
