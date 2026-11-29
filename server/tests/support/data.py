import re
import unicodedata
from collections.abc import Iterable

NON_ALPHANUMERIC = re.compile(r"[^a-z0-9]+")
SERIAL_LIMIT = 10**8


def cpf(n: int) -> str:
    # o zero à esquerda impede os 11 dígitos iguais, que o validador recusa
    return with_cpf_check_digits(f"{_serial(n):09d}")


def cnpj(n: int) -> str:
    return with_cnpj_check_digits(f"{_serial(n):08d}0001")


def email(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    slug = NON_ALPHANUMERIC.sub(".", ascii_name.lower()).strip(".")
    return f"{slug}@example.com"


def with_cpf_check_digits(base: str) -> str:
    for _ in range(2):
        base += _mod11(base, range(len(base) + 1, 1, -1))
    return base


def with_cnpj_check_digits(base: str) -> str:
    for _ in range(2):
        # pesos de 2 a 9 a partir da direita, como manda a Receita
        base += _mod11(base, [i % 8 + 2 for i in reversed(range(len(base)))])
    return base


def with_wrong_check_digit(document: str) -> str:
    return document[:-1] + str((int(document[-1]) + 1) % 10)


def _mod11(digits: str, weights: Iterable[int]) -> str:
    remainder = sum(int(d) * w for d, w in zip(digits, weights, strict=True)) % 11
    return "0" if remainder < 2 else str(11 - remainder)


def _serial(n: int) -> int:
    if not 1 <= n < SERIAL_LIMIT:
        raise ValueError(f"serial out of range: {n}")
    return n
