import pytest

from tests.support.shop import buy, line, want

LOCKED = "A unidade não pode mudar depois que o produto recebeu interesse ou foi vendido"
SOLD = (
    "Este produto já foi vendido e não pode ser removido. "
    "Zere a quantidade para tirá-lo do catálogo"
)


def change_unit(farmer, product: dict, unit: str):
    return farmer.patch(f"/api/products/{product['public_id']}", json={"unit": unit})


@pytest.fixture(scope="module")
def ugo(world):
    return world.farmer("Ugo Silva")


@pytest.fixture(scope="module")
def xavier(world):
    return world.farmer("Xavier Melo")


@pytest.fixture(scope="module")
def vera(world):
    return world.manager("Vera Pinto", building_name="Edifício Jacarandá")


@pytest.fixture(scope="module")
def wagner(world, vera):
    return world.resident("Wagner Dias", vera)


def test_unit_changes_while_nobody_wants_the_product(world, ugo, story):
    # a Couve nasce antes do produto e a Rúcula depois, e nenhuma é pedida
    kale = world.product(ugo, name="Couve")
    story.product = world.product(ugo)
    story.others = [kale, world.product(ugo, name="Rúcula")]

    response = change_unit(ugo, story.product, "duzia")

    assert response.status_code == 200
    assert response.json()["unit"] == "duzia"
    assert response.json()["unit_locked"] is False


def test_interest_locks_the_unit(ugo, wagner, story):
    created = want(wagner, story.product, quantity=2)
    story.interest = created.json()

    changed = change_unit(ugo, story.product, "kg")
    same = change_unit(ugo, story.product, "duzia")
    others = [change_unit(ugo, product, "duzia") for product in story.others]

    assert created.status_code == 201
    assert changed.status_code == 409
    assert changed.json()["detail"] == LOCKED
    assert same.status_code == 200
    assert same.json()["unit"] == "duzia"
    assert same.json()["unit_locked"] is True
    assert [other.status_code for other in others] == [200, 200]
    assert not any(other.json()["unit_locked"] for other in others)


def test_removed_interest_unlocks_the_unit(ugo, wagner, story):
    removed = wagner.delete(f"/api/interests/{story.interest['public_id']}")

    response = change_unit(ugo, story.product, "kg")

    assert removed.status_code == 204
    assert response.status_code == 200
    assert response.json()["unit"] == "kg"
    assert response.json()["unit_locked"] is False


def test_sale_locks_the_unit_for_good(ugo, vera, story):
    bought = buy(vera, line(story.product))
    cancelled = vera.post(f"/api/purchases/{bought.json()['public_id']}/cancel")

    changed = change_unit(ugo, story.product, "duzia")
    removed = ugo.delete(f"/api/products/{story.product['public_id']}")
    others = [change_unit(ugo, product, "kg") for product in story.others]
    removals = [ugo.delete(f"/api/products/{product['public_id']}") for product in story.others]

    assert bought.status_code == 201
    assert cancelled.status_code == 200
    assert changed.status_code == 409
    assert changed.json()["detail"] == LOCKED
    assert removed.status_code == 409
    assert removed.json()["detail"] == SOLD
    assert [other.status_code for other in others] == [200, 200]
    assert [removal.status_code for removal in removals] == [204, 204]


def test_another_farmer_learns_nothing_about_the_sale(xavier, story):
    response = change_unit(xavier, story.product, "duzia")

    assert response.status_code == 403
    assert response.json()["detail"] == "Você só pode alterar seus produtos"
