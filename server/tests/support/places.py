from math import asin, atan2, cos, degrees, radians, sin

from src.services.distance_service import EARTH_RADIUS_KM

Point = tuple[float, float]

# a Praça da Sé, onde fica o prédio das jornadas
BUILDING_POINT: Point = (-23.5503898, -46.633081)


def km_away(km: float, origin: Point = BUILDING_POINT) -> Point:
    # o destino na esfera, a 45 graus, com o raio que o serviço usa
    latitude, longitude = radians(origin[0]), radians(origin[1])
    angle, bearing = km / EARTH_RADIUS_KM, radians(45)
    to_latitude = asin(sin(latitude) * cos(angle) + cos(latitude) * sin(angle) * cos(bearing))
    to_longitude = longitude + atan2(
        sin(bearing) * sin(angle) * cos(latitude),
        cos(angle) - sin(latitude) * sin(to_latitude),
    )
    return degrees(to_latitude), degrees(to_longitude)
