import time
from collections.abc import Iterator
from types import SimpleNamespace

import httpx
import pytest
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from src.api import rate_limits
from src.api.deps import (
    RECENT_ADDRESSES,
    RECENT_COMPANIES,
    get_brasilapi_connector,
    get_cnpja_connector,
    get_session,
)
from src.connectors import http as connectors_http
from src.connectors.brasilapi import BrasilApiConnector
from src.connectors.cnpja import CnpjaConnector
from src.main import app
from tests.support.fakes import FakeBrasilApi, FakeCnpja
from tests.support.world import World

# sem a espera entre as tentativas, e o prazo total segue no relógio real
NO_RETRY_PAUSE = SimpleNamespace(sleep=lambda _seconds: None, monotonic=time.monotonic)


@pytest.fixture(scope="module")
def world() -> Iterator[World]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    SQLModel.metadata.create_all(engine)
    brasilapi, cnpja = FakeBrasilApi(), FakeCnpja()
    brasilapi_client = httpx.Client(transport=httpx.MockTransport(brasilapi.handle))
    cnpja_client = httpx.Client(transport=httpx.MockTransport(cnpja.handle))

    def session() -> Iterator[Session]:
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = session
    app.dependency_overrides[get_brasilapi_connector] = lambda: BrasilApiConnector(brasilapi_client)
    app.dependency_overrides[get_cnpja_connector] = lambda: CnpjaConnector(cnpja_client)
    for limiter in rate_limits.ALL_LIMITERS:
        limiter.reset()
    RECENT_ADDRESSES.reset()
    RECENT_COMPANIES.reset()
    world = World(engine, brasilapi, cnpja)
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(connectors_http, "time", NO_RETRY_PAUSE)
        yield world
    world.close()
    brasilapi_client.close()
    cnpja_client.close()
    app.dependency_overrides.clear()
    SQLModel.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture(scope="module")
def story() -> SimpleNamespace:
    return SimpleNamespace()
