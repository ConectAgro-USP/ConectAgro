from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, date, datetime

import time_machine

from src.models.product import BUSINESS_TZ


def today() -> date:
    return datetime.now(BUSINESS_TZ).date()


@contextmanager
def travel(to: datetime) -> Iterator[None]:
    if to.tzinfo is None:
        raise ValueError("give the destination a time zone")
    # só para trás, o token feito agora segue valendo no passado
    if to >= datetime.now(UTC):
        raise ValueError("travel only to the past")
    # o número, e não a data com fuso, não troca o TZ do processo no Linux
    with time_machine.travel(to.timestamp(), tick=True):
        yield
