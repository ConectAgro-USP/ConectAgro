# X11, a borda da caixa do SQL só era vista a 45 graus do prédio das jornadas
from typing import NamedTuple

import pytest
from fastapi.testclient import TestClient
from haversine import Direction, inverse_haversine
from sqlmodel import Session

from tests.support.places import BUILDING_POINT, Point, km_away
from tests.support.seed import add_building, add_farmer, add_user, login
from tests.support.shop import distances

BOA_VISTA: Point = (2.8235, -60.6758)
HIGH_NORTH: Point = (89.5, -46.0)


class Place(NamedTuple):
    building: Point
    farmers: list[Point]
    # por distância, os primeiros sem raio e todos os do raio de 5 km
    nearest: list[float]
    inside: list[float]


def due(direction: Direction, km: float) -> Point:
    # pelo raio da biblioteca haversine, que não muda com o do serviço
    return inverse_haversine(BUILDING_POINT, km, direction)


# a API mostra 5 km para quem está a 5,0004 km, e só a caixa os deixa de fora
BORDER = [due(Direction.EAST, 5.0), due(Direction.EAST, 5.0004), due(Direction.WEST, 5.0004)]
FAR_AWAY = [
    Place(BUILDING_POINT, BORDER, nearest=[5.0, 5.0, 5.0], inside=[5.0]),
    # ao norte do equador
    Place(BOA_VISTA, [km_away(4.9, BOA_VISTA)], nearest=[4.9], inside=[4.9]),
    # no polo sul, a caixa dá a volta ao mundo
    Place((-90.0, 0.0), [(-89.99, 100.0)], nearest=[1.11], inside=[1.11]),
    # a 3,3 km do polo norte, a caixa para na longitude 134
    Place((89.97, -46.0), [(89.99, 133.5), (89.98503, 134.5)], nearest=[4.45, 5.0], inside=[4.45]),
    # a 89,5 graus, o de 5,0004 km fica logo além da borda leste da caixa
    Place(
        HIGH_NORTH,
        [km_away(4.0, HIGH_NORTH), (89.502026, -40.83982)],
        nearest=[4.0, 5.0],
        inside=[4.0],
    ),
]
# dentro da caixa, o raio compara a distância arredondada que a API mostra
ROUNDED = [
    Place(BUILDING_POINT, [km_away(5.004), km_away(5.006)], nearest=[5.0, 5.01], inside=[5.0])
]


@pytest.mark.usefixtures("brasilapi")
@pytest.mark.parametrize("places", [FAR_AWAY, ROUNDED], ids=["far-away", "rounded-distance"])
def test_radius_keeps_its_border_anywhere(
    client: TestClient, session: Session, places: list[Place]
):
    managers = []
    for n, place in enumerate(places):
        manager = add_user(session, f"sindico{n}@example.com")
        add_building(session, manager, latitude=place.building[0], longitude=place.building[1])
        for m, (latitude, longitude) in enumerate(place.farmers):
            user = add_user(session, f"agricultor{n}{m}@example.com")
            add_farmer(session, user, latitude=latitude, longitude=longitude)
        managers.append(manager)

    seen = []
    for manager, place in zip(managers, places, strict=True):
        login(client, manager)
        nearest = distances(client.get("/api/farmers", params={"sort": "distance"}))
        inside = distances(client.get("/api/farmers", params={"max_distance_km": 5}))
        seen.append((nearest[: len(place.farmers)], inside))

    assert seen == [(place.nearest, place.inside) for place in places]
