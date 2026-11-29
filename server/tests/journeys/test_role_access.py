from uuid import uuid4

import pytest

FARMER_ONLY = "Acesso permitido apenas para agricultores"
MANAGER_ONLY = "Acesso permitido apenas para síndicos"
RESIDENT_ONLY = "Acesso permitido apenas para moradores"
BUILDING_ONLY = "Acesso permitido apenas para moradores e síndicos"
PENDING = "Seu vínculo com o prédio está aguardando aprovação do síndico"

ROUTES = {
    "farmer": [
        ("GET", "/api/products/me"),
        ("POST", "/api/products"),
        ("GET", "/api/farmers/me/sales"),
        ("PATCH", "/api/purchases/{id}/parts/me/status"),
        ("GET", "/api/farmers/me/reviews"),
    ],
    "manager": [
        ("GET", "/api/apartments/me/buyers"),
        ("GET", "/api/apartments/me/needs"),
        ("GET", "/api/apartments/me/purchases"),
        ("POST", "/api/purchases"),
        ("POST", "/api/purchases/{id}/cancel"),
    ],
    "resident": [
        ("POST", "/api/interests"),
        ("GET", "/api/interests/me"),
    ],
    "building": [
        ("GET", "/api/farmers"),
        ("GET", "/api/products/{id}/contact"),
        ("GET", "/api/reviews/me"),
        ("GET", "/api/purchases/reviewable"),
    ],
}


@pytest.fixture(scope="module")
def actors(world):
    manager = world.manager("Sandra Melo", building_name="Edifício Ipê")
    return {
        "no-profile": world.account("Nina Rocha"),
        "farmer": world.farmer("Fausto Lima"),
        "manager": manager,
        "approved-resident": world.resident("Rita Gomes", manager),
        "pending-resident": world.resident("Pedro Alves", manager, approve=False),
    }


@pytest.mark.parametrize(
    ("role", "refusals"),
    [
        (
            "no-profile",
            {
                "farmer": FARMER_ONLY,
                "manager": MANAGER_ONLY,
                "resident": RESIDENT_ONLY,
                "building": BUILDING_ONLY,
            },
        ),
        (
            "farmer",
            {"manager": MANAGER_ONLY, "resident": RESIDENT_ONLY, "building": BUILDING_ONLY},
        ),
        ("manager", {"farmer": FARMER_ONLY, "resident": RESIDENT_ONLY}),
        ("approved-resident", {"farmer": FARMER_ONLY, "manager": MANAGER_ONLY}),
        (
            "pending-resident",
            {
                "farmer": FARMER_ONLY,
                "manager": MANAGER_ONLY,
                "resident": PENDING,
                "building": PENDING,
            },
        ),
    ],
    ids=["no-profile", "farmer", "manager", "approved-resident", "pending-resident"],
)
def test_each_role_is_kept_out_of_the_others_routes(actors, role, refusals):
    actor = actors[role]

    for group, message in refusals.items():
        for method, path in ROUTES[group]:
            body = {} if method in ("POST", "PATCH") else None
            response = actor.client.request(method, path.format(id=uuid4()), json=body)

            assert response.status_code == 403, f"{role} {method} {path}"
            assert response.json()["detail"] == message, f"{role} {method} {path}"
