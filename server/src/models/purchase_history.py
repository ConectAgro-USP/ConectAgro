from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from uuid import UUID

from sqlmodel import Field, SQLModel

from src.models.pagination import PageParams, PaginatedResponse
from src.models.product import ProductUnit
from src.models.purchase import PurchasePartRead, PurchaseProductRead, PurchaseRead, PurchaseStatus


class PurchaseHistoryFilters(PageParams):
    status: PurchaseStatus | None = None
    date_from: date | None = None
    # o filtro soma um dia a esta data, e o último dia do calendário daria erro
    date_to: date | None = Field(default=None, lt=date.max)


class SalesSort(StrEnum):
    RECENT = "recent"
    # a entrega mais próxima primeiro, e as atrasadas antes de todas
    DELIVERY = "delivery"


class SalesFilters(PurchaseHistoryFilters):
    apartment_public_id: UUID | None = None
    sort: SalesSort = SalesSort.RECENT


class BuildingPurchasesFilters(PurchaseHistoryFilters):
    farmer_public_id: UUID | None = None


class PurchaseItemRead(PurchaseProductRead):
    product_name: str
    product_unit: ProductUnit
    subtotal: Decimal


class SaleRead(SQLModel):
    purchase_public_id: UUID
    apartment_public_id: UUID
    building_name: str
    delivery_address: str | None
    delivery_zip_code: str
    manager_name: str
    manager_cellphone: str | None
    purchased_at: datetime
    expected_delivery_date: date
    status: PurchaseStatus
    closed_at: datetime | None
    total: Decimal
    purchase_products: list[PurchaseItemRead]


class PurchasePartHistoryRead(PurchasePartRead):
    farmer_short_name: str
    farmer_picture_url: str | None
    total: Decimal
    purchase_products: list[PurchaseItemRead]


class BuildingPurchaseRead(PurchaseRead):
    total: Decimal
    purchase_parts: list[PurchasePartHistoryRead]


class CounterpartRead(SQLModel):
    public_id: UUID
    name: str


class HistoryPage[T](PaginatedResponse[T]):
    realized_total: Decimal
    expected_total: Decimal
    # todos com quem já houve pedido, para a tela montar o filtro
    counterparts: list[CounterpartRead]


SalesHistory = HistoryPage[SaleRead]
BuildingPurchasesHistory = HistoryPage[BuildingPurchaseRead]
