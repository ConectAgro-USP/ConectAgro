from types import SimpleNamespace

import pytest

from tests.support.shop import ago, bought, catalog_ratings, delivered, line, review_of, reviewable


@pytest.fixture(scope="module")
def marta(world, nilo):
    # entre o Nilo e o Rui, B16-08 falha se a junção das notas aceitar outro id
    return world.farmer("Marta Lopes")


@pytest.fixture(scope="module")
def nilo(world):
    return world.farmer("Nilo Reis")


@pytest.fixture(scope="module")
def olga(world):
    return world.manager("Olga Duarte", building_name="Edifício Orquídea")


@pytest.fixture(scope="module")
def pedro(world, olga):
    return world.resident("Pedro Aguiar", olga)


@pytest.fixture(scope="module")
def quico(world):
    return world.manager("Quico Barros", building_name="Edifício Quaresmeira")


@pytest.fixture(scope="module")
def rui(world, marta):
    return world.farmer("Rui Matos")


@pytest.fixture(scope="module")
def products(world, nilo, marta, rui) -> SimpleNamespace:
    # no mesmo tique do relógio, o empate dos sem nota cairia no uuid sorteado
    return SimpleNamespace(
        nilo=ago(3, world.product, nilo, name="Alface 100% hidropônica"),
        marta=ago(2, world.product, marta, name="Tomate", description="Cultivo 100% orgânico"),
        rui=ago(1, world.product, rui, name="%Promo de cenoura"),
    )


@pytest.fixture(scope="module")
def purchase(olga, products) -> str:
    return bought(olga, line(products.marta, quantity=2))


@pytest.fixture(scope="module")
def review_url(purchase, products) -> str:
    return f"/api/purchases/{purchase}/farmers/{products.marta['farmer_public_id']}/reviews"


def test_review_waits_for_the_delivery(olga, purchase, review_url):
    # o menor e o maior uuid ficam antes e depois de todo agricultor da compra
    outside = [f"/api/purchases/{purchase}/farmers/{digit * 32}/reviews" for digit in "0f"]
    sent = [olga.post(url, json={"rating": 4}) for url in (review_url, *outside)]

    waiting = (409, "O agricultor só pode ser avaliado depois da entrega")
    not_part = (404, "O agricultor não faz parte desta compra")
    assert [(r.status_code, r.json().get("detail")) for r in sent] == [waiting, not_part, not_part]


def test_delivery_opens_the_review(marta, olga, pedro, purchase):
    delivered(marta, purchase)

    assert reviewable(olga) == reviewable(pedro) == [(purchase, ["Tomate"])]


@pytest.mark.parametrize(
    ("who", "rating", "status_code", "message"),
    [
        ("olga", 0, 422, "Informe um valor maior ou igual a 1"),
        ("olga", 1, 201, None),
        ("pedro", 5, 201, None),
        ("pedro", 6, 422, "Informe um valor menor ou igual a 5"),
    ],
    ids=["below-min", "min", "max", "above-max"],
)
def test_rating_limits(olga, pedro, review_url, who, rating, status_code, message):
    author = {"olga": olga, "pedro": pedro}[who]

    response = author.post(review_url, json={"rating": rating})

    assert response.status_code == status_code
    if message:
        assert response.json()["detail"][0]["msg"] == message


def test_one_review_per_author(olga, review_url):
    response = olga.post(review_url, json={"rating": 3})

    assert response.status_code == 409
    assert response.json()["detail"] == "Você já avaliou este agricultor nesta compra"


def test_another_building_cannot_review(olga, quico, products, purchase, review_url, story):
    story.theirs = theirs = bought(quico, line(products.marta))
    sent = [quico.post(review_url, json={"rating": 3})]
    sent += [olga.post(review_url.replace(purchase, theirs), json={"rating": 3})]
    for actor, other in ((quico, purchase), (olga, theirs)):
        sent += [actor.get(f"/api/purchases/{other}"), actor.post(f"/api/purchases/{other}/cancel")]

    denied = (403, "Você não tem acesso a esta compra")
    assert [(r.status_code, r.json().get("detail")) for r in sent] == [denied] * 6


def test_only_the_author_edits_the_review(olga, pedro):
    before = review_of(olga)
    comment = "a" * 500

    edited = olga.patch(f"/api/reviews/{before['public_id']}", json={"comment": comment})
    refused = pedro.patch(f"/api/reviews/{before['public_id']}", json={"comment": "outra"})

    assert before["updated_at"] is None
    assert (edited.status_code, refused.status_code) == (200, 403)
    assert (edited.json()["rating"], edited.json()["comment"]) == (1, comment)
    assert edited.json()["updated_at"] is not None
    assert refused.json()["detail"] == "Você só pode alterar suas avaliações"
    assert review_of(olga)["comment"] == comment


def test_farmer_reads_reviews_without_authors(world, marta, quico, purchase, review_url, story):
    keys = {"rating", "comment", "public_id", "created_at", "updated_at"}
    # o próprio agricultor vê de qual entrega veio, e ninguém vê o autor
    own_keys = keys | {"product_names", "delivered_at"}
    farmer = marta.profile()["farmer"]["public_id"]
    delivered(marta, story.theirs)
    added = quico.post(review_url.replace(purchase, story.theirs), json={"rating": 4})
    own = marta.get("/api/farmers/me/reviews")
    public = world.visitor().get(f"/api/farmers/{farmer}/reviews")

    assert [r.status_code for r in (added, own, public)] == [201, 200, 200]
    for body, key, fields in ((own.json(), "reviews", own_keys), (public.json(), "items", keys)):
        assert (body["average_rating"], body["reviews_count"]) == (3.33, 3)
        assert sorted(review["rating"] for review in body[key]) == [1, 4, 5]
        assert all(set(review) == fields for review in body[key])


def test_rated_farmer_comes_first_in_the_catalog(olga, products):
    marta, nilo, rui = (products.marta, 3.33, 3), (products.nilo, None, 0), (products.rui, None, 0)
    searches = [{}, {"sort": "highest_rating", "q": "%"}, {"q": "%"}]
    # com texto, o nome que começa por ele, o que o contém e então a descrição
    orders = [[marta, nilo, rui], [marta, nilo, rui], [rui, nilo, marta]]
    for params, order in zip(searches, orders, strict=True):
        ranked = [(product["public_id"], *rating) for product, *rating in order]
        assert catalog_ratings(olga, **params) == ranked
