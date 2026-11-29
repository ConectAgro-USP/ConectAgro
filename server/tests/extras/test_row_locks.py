# X4, compra e remoção simultâneas vendiam estoque que não existia
from unittest.mock import create_autospec
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql
from sqlmodel import Session

from src.models.apartment import Apartment
from src.models.farmer import Farmer
from src.repository.interest_repository import InterestRepository
from src.repository.product_repository import ProductRepository
from tests.support.isolation import foreign_keys_enforced, meanwhile
from tests.support.seed import add_product, add_purchase, login

SOLD = (
    "Este produto já foi vendido e não pode ser removido. "
    "Zere a quantidade para tirá-lo do catálogo"
)


def mocked_session() -> Session:
    return create_autospec(Session, instance=True)


def executed(session: Session):
    return session.exec.call_args.args[0]


def on_postgres(statement):
    # sem o dialeto, toda trava sai como FOR UPDATE
    return statement.compile(dialect=postgresql.dialect())


def test_reading_the_product_of_a_new_interest_takes_a_key_share_lock():
    session = mocked_session()
    public_id = uuid4()

    InterestRepository(session).lock_product_by_public_id(public_id)

    statement = executed(session)
    compiled = on_postgres(statement)
    assert str(compiled).endswith("FOR KEY SHARE")
    assert "WHERE products.public_id = " in str(compiled)
    assert list(compiled.params.values()) == [public_id]
    assert statement.get_execution_options()["populate_existing"]


def test_reading_an_interest_to_change_it_locks_the_row():
    session = mocked_session()
    public_id = uuid4()

    InterestRepository(session).lock_by_public_id(public_id)

    statement = executed(session)
    compiled = on_postgres(statement)
    assert str(compiled).endswith("FOR UPDATE")
    assert "WHERE interests.public_id = " in str(compiled)
    assert list(compiled.params.values()) == [public_id]
    assert statement.get_execution_options()["populate_existing"]


def test_lock_product_locks_the_row():
    session = mocked_session()

    ProductRepository(session).lock_product(7)

    compiled = on_postgres(executed(session))
    assert str(compiled).endswith("FOR UPDATE")
    assert "WHERE products.id = " in str(compiled)
    assert list(compiled.params.values()) == [7]


def test_sale_saved_meanwhile_keeps_the_product(
    client: TestClient, session: Session, building: Apartment, joao: Farmer
):
    lettuce = add_product(session, joao, "Alface")
    path = f"/api/products/{lettuce.public_id}"
    login(client, joao.user)

    def sell(other: Session) -> None:
        add_purchase(other, building, (lettuce, 1))

    # a venda chega depois da conferência das vendas e antes da remoção
    with foreign_keys_enforced(), meanwhile("DELETE FROM product_pictures", sell) as ran:
        response = client.delete(path)

    assert ran
    assert response.status_code == 409
    assert response.json()["detail"] == SOLD
    assert client.get(path).status_code == 200
