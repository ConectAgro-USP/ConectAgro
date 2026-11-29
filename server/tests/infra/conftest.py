from pathlib import Path

import pytest

from src.core.config import settings
from tests.support.isolation import (  # noqa: F401
    client,
    reset_rate_limits,
    reset_recent_lookups,
    session,
    setup_database,
)


@pytest.fixture
def db_url(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> str:
    # banco em arquivo para os testes das migrações
    url = f"sqlite:///{(tmp_path / 'migrations.db').as_posix()}"
    monkeypatch.setattr(settings, "DATABASE_URL", url)
    return url
