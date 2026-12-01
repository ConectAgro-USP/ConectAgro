from src.models.apartment import Apartment
from src.models.farmer import Farmer

# coordenadas que a BrasilAPI dá na resposta PAULISTA, do CEP 01310200
PAULISTA_POINT = (-23.5475, -46.63611)


def point_of(profile: Apartment | Farmer) -> tuple[float | None, float | None]:
    return profile.latitude, profile.longitude
