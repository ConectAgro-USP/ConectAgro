from collections.abc import Callable, Generator, Iterator
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from src.api import rate_limits
from src.api.deps import RECENT_ADDRESSES, RECENT_COMPANIES, get_session
from src.main import app

engine_test = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


def override_get_session():
    with Session(engine_test) as session:
        yield session


@pytest.fixture(autouse=True)
def setup_database():
    SQLModel.metadata.create_all(engine_test)
    app.dependency_overrides[get_session] = override_get_session
    yield
    app.dependency_overrides.clear()
    SQLModel.metadata.drop_all(engine_test)


@pytest.fixture(autouse=True)
def reset_rate_limits():
    for limiter in rate_limits.ALL_LIMITERS:
        limiter.reset()


@pytest.fixture(autouse=True)
def reset_recent_lookups():
    RECENT_COMPANIES.reset()
    RECENT_ADDRESSES.reset()


@pytest.fixture
def session() -> Generator[Session, None, None]:
    with Session(engine_test) as session:
        yield session


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


@contextmanager
def meanwhile(statement_start: str, action: Callable[[Session], None]) -> Iterator[list[str]]:
    # outro pedido grava numa sessão à parte, logo antes do comando dado
    ran: list[str] = []

    def act(_conn, _cursor, statement: str, _parameters, _context, _executemany) -> None:
        if not ran and statement.lstrip().startswith(statement_start):
            ran.append(statement)
            with Session(engine_test) as other:
                action(other)

    event.listen(engine_test, "before_cursor_execute", act)
    try:
        yield ran
    finally:
        event.remove(engine_test, "before_cursor_execute", act)


@contextmanager
def foreign_keys_enforced() -> Iterator[None]:
    # com o pragma, o SQLite cobra a chave estrangeira como o PostgreSQL
    def pragma(value: str) -> None:
        connection = engine_test.raw_connection()
        connection.driver_connection.execute(f"PRAGMA foreign_keys={value}")
        connection.close()

    pragma("ON")
    try:
        yield
    finally:
        pragma("OFF")
