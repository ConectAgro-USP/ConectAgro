# linhas gravadas direto no banco, só para infra e extras
from datetime import date, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel

from src.core.security import create_access_token
from src.models.apartment import Apartment
from src.models.buyer import Buyer, LinkStatus
from src.models.farmer import Farmer
from src.models.interest import Interest
from src.models.product import BUSINESS_TZ, Product
from src.models.purchase import Purchase, PurchasePart, PurchaseProduct, PurchaseStatus
from src.models.user import User

# CNPJs reais com dígitos verificadores válidos
BANCO_DO_BRASIL_CNPJ = "00000000000191"
ITAU_CNPJ = "60701190000104"


def _save[Row: SQLModel](session: Session, row: Row) -> Row:
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def add_user(
    session: Session, email: str, name: str = "Ana Souza", cpf: str | None = None, **overrides
) -> User:
    return _save(session, User(email=email, name=name, cpf=cpf, **overrides))


def login(client: TestClient, user: User) -> None:
    client.cookies.set("access_token", create_access_token(user.id, user.session_version))


def add_farmer(session: Session, user: User, **overrides) -> Farmer:
    return _save(session, Farmer(user_id=user.id, zip_code="01310200", **overrides))


def add_product(session: Session, farmer: Farmer, name: str = "Alface", **overrides) -> Product:
    data = {
        "name": name,
        "quantity": 10,
        "price": Decimal("2.50"),
        "expiration_date": datetime.now(BUSINESS_TZ).date() + timedelta(days=30),
        "farmer_id": farmer.id,
    }
    return _save(session, Product(**{**data, **overrides}))


def add_building(
    session: Session,
    manager: User,
    name: str = "Edifício Araraquara",
    cnpj: str = BANCO_DO_BRASIL_CNPJ,
    **overrides,
) -> Apartment:
    building = Apartment(
        manager_id=manager.id,
        building_name=name,
        zip_code="01310200",
        building_cnpj=cnpj,
        **overrides,
    )
    return _save(session, building)


def add_resident(
    session: Session,
    building: Apartment,
    user: User,
    unit: str = "42",
    link_status: LinkStatus = LinkStatus.PENDENTE,
    **overrides,
) -> Buyer:
    resident = Buyer(
        user_id=user.id,
        apartment_id=building.id,
        unit=unit,
        link_status=link_status,
        **overrides,
    )
    return _save(session, resident)


def add_interest(session: Session, buyer: Buyer, product: Product, **overrides) -> Interest:
    # pelos ids, porque o morador e o produto podem ser de outra sessão
    data = {"buyer_id": buyer.id, "product_id": product.id, "quantity": 1}
    return _save(session, Interest(**{**data, **overrides}))


def add_purchase(
    session: Session,
    building: Apartment,
    *items: tuple[Product, int],
    status: PurchaseStatus = PurchaseStatus.EM_PROGRESSO,
    closed_at: datetime | None = None,
    **overrides,
) -> Purchase:
    data = {"expected_delivery_date": date(2030, 1, 1), **overrides}
    purchase = Purchase(apartment_id=building.id, **data)
    parts = {}
    for product, quantity in items:
        if product.farmer_id not in parts:
            part = PurchasePart(farmer_id=product.farmer_id, status=status, closed_at=closed_at)
            parts[product.farmer_id] = part
        # pelo id, porque o produto pode ser de outra sessão
        parts[product.farmer_id].purchase_products.append(
            PurchaseProduct(product_id=product.id, quantity=quantity, unit_price=product.price)
        )
    purchase.purchase_parts = list(parts.values())
    return _save(session, purchase)


@pytest.fixture
def ana(client: TestClient, session: Session) -> User:
    user = add_user(session, "ana@example.com")
    login(client, user)
    return user


@pytest.fixture
def manager(session: Session) -> User:
    return add_user(session, "sindico@example.com")


@pytest.fixture
def building(session: Session, manager: User) -> Apartment:
    return add_building(session, manager)


@pytest.fixture
def joao(session: Session) -> Farmer:
    return add_farmer(session, add_user(session, "joao@example.com", name="João Lima"))
