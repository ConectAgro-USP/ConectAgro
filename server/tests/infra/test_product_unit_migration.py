from uuid import uuid4

from sqlalchemy import text
from sqlmodel import create_engine

from alembic import command
from tests.infra.migrations import alembic_config


def test_upgrade_sells_existing_products_by_kilo(db_url: str) -> None:
    command.upgrade(alembic_config(), "c8940e9e4b4c")
    engine = create_engine(db_url)
    with engine.begin() as connection:
        # SQL cru, porque o model Product descreve o schema do head
        connection.execute(
            text("INSERT INTO users (email, name, created_at) VALUES ('j@x.com', 'J', 0)")
        )
        connection.execute(
            text("INSERT INTO farmers (public_id, zip_code, user_id) VALUES (:id, '01310200', 1)"),
            {"id": uuid4().hex},
        )
        connection.execute(
            text(
                "INSERT INTO products (public_id, name, quantity, price, expiration_date, "
                "created_at, farmer_id, is_available) "
                "VALUES (:id, 'Alface', 5, 3, '2030-01-01', 0, 1, 1)"
            ),
            {"id": uuid4().hex},
        )

    command.upgrade(alembic_config(), "8b1c98fb0e68")

    with engine.connect() as connection:
        units = connection.execute(text("SELECT unit FROM products")).scalars().all()
    engine.dispose()

    assert units == ["kg"]
