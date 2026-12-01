from collections.abc import Iterator

import httpx
import pytest

from src.api.deps import get_brasilapi_connector
from src.connectors.brasilapi import BrasilApiConnector
from src.main import app
from tests.support.fakes import FakeBrasilApi
from tests.support.isolation import (  # noqa: F401
    client,
    reset_rate_limits,
    reset_recent_lookups,
    session,
    setup_database,
)
from tests.support.seed import ana, building, joao, manager  # noqa: F401


@pytest.fixture
def brasilapi() -> Iterator[FakeBrasilApi]:
    # sem CEP algum, e nenhuma consulta sai para a rede
    fake = FakeBrasilApi()
    with httpx.Client(transport=httpx.MockTransport(fake.handle)) as http:
        app.dependency_overrides[get_brasilapi_connector] = lambda: BrasilApiConnector(http)
        yield fake
