from datetime import UTC, date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import TYPE_CHECKING, Literal, Optional
from uuid import UUID, uuid4

from pydantic import field_validator
from sqlalchemy import DateTime, UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel

from .product import BUSINESS_TZ, INT4_MAX, ProductUnit

if TYPE_CHECKING:
    from .apartment import Apartment
    from .farmer import Farmer
    from .product import Product

MAX_PURCHASE_ITEMS = 100
ZERO = Decimal("0.00")


class PurchaseStatus(StrEnum):
    EM_PROGRESSO = "EM PROGRESSO"
    ENTREGUE = "ENTREGUE"
    CANCELADA = "CANCELADA"


class PurchaseBase(SQLModel):
    expected_delivery_date: date


class Purchase(PurchaseBase, table=True):
    __tablename__ = "purchases"

    id: int | None = Field(default=None, primary_key=True)
    public_id: UUID = Field(default_factory=uuid4, unique=True, index=True)

    created_at: datetime = Field(
        default_factory=lambda: datetime.now(UTC), sa_type=DateTime(timezone=True)
    )
    closed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))

    apartment_id: int = Field(foreign_key="apartments.id", index=True)

    apartment: Optional["Apartment"] = Relationship(back_populates="purchases")
    purchase_parts: list["PurchasePart"] = Relationship(
        back_populates="purchase",
        cascade_delete=True,
        sa_relationship_kwargs={"order_by": "PurchasePart.id"},
    )

    @property
    def status(self) -> PurchaseStatus:
        statuses = {part.status for part in self.purchase_parts}
        if not statuses or PurchaseStatus.EM_PROGRESSO in statuses:
            return PurchaseStatus.EM_PROGRESSO
        # sem parte em aberto, uma entrega basta para a compra contar como entregue
        if PurchaseStatus.ENTREGUE in statuses:
            return PurchaseStatus.ENTREGUE
        return PurchaseStatus.CANCELADA

    @property
    def apartment_public_id(self) -> UUID | None:
        return self.apartment.public_id if self.apartment else None

    @property
    def total(self) -> Decimal:
        # a parte cancelada fica fora do valor da compra
        parts = [part for part in self.purchase_parts if part.status != PurchaseStatus.CANCELADA]
        return sum((part.total for part in parts), ZERO)


class PurchasePart(SQLModel, table=True):
    __tablename__ = "purchase_parts"
    __table_args__ = (
        UniqueConstraint("purchase_id", "farmer_id", name="uq_purchase_parts_purchase_farmer"),
    )

    id: int | None = Field(default=None, primary_key=True)
    public_id: UUID = Field(default_factory=uuid4, unique=True, index=True)

    purchase_id: int = Field(foreign_key="purchases.id")
    farmer_id: int = Field(foreign_key="farmers.id", index=True)

    status: PurchaseStatus = PurchaseStatus.EM_PROGRESSO
    closed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))

    purchase: Optional["Purchase"] = Relationship(back_populates="purchase_parts")
    farmer: Optional["Farmer"] = Relationship(back_populates="purchase_parts")
    purchase_products: list["PurchaseProduct"] = Relationship(
        back_populates="purchase_part",
        cascade_delete=True,
        sa_relationship_kwargs={"order_by": "PurchaseProduct.product_id"},
    )

    @property
    def farmer_public_id(self) -> UUID | None:
        return self.farmer.public_id if self.farmer else None

    @property
    def farmer_short_name(self) -> str | None:
        return self.farmer.short_name if self.farmer else None

    @property
    def farmer_picture_url(self) -> str | None:
        return self.farmer.picture_url if self.farmer else None

    @property
    def total(self) -> Decimal:
        return sum((item.subtotal for item in self.purchase_products), ZERO)


class PurchaseProductBase(SQLModel):
    quantity: int = Field(gt=0, le=INT4_MAX)
    unit_price: Decimal = Field(ge=0, max_digits=8, decimal_places=2)


class PurchaseProduct(PurchaseProductBase, table=True):
    __tablename__ = "purchase_products"

    purchase_part_id: int = Field(foreign_key="purchase_parts.id", primary_key=True)
    product_id: int = Field(foreign_key="products.id", primary_key=True, index=True)

    purchase_part: Optional["PurchasePart"] = Relationship(back_populates="purchase_products")
    product: Optional["Product"] = Relationship()

    @property
    def product_public_id(self) -> UUID | None:
        return self.product.public_id if self.product else None

    @property
    def product_name(self) -> str | None:
        return self.product.name if self.product else None

    @property
    def product_unit(self) -> ProductUnit | None:
        return self.product.unit if self.product else None

    @property
    def subtotal(self) -> Decimal:
        return self.quantity * self.unit_price


class PurchaseItemCreate(SQLModel):
    product_public_id: UUID
    quantity: int = Field(gt=0, le=INT4_MAX)
    unit_price: Decimal = Field(ge=0, max_digits=8, decimal_places=2)
    unit: ProductUnit | None = None


class PurchaseCreate(PurchaseBase):
    items: list[PurchaseItemCreate] = Field(min_length=1, max_length=MAX_PURCHASE_ITEMS)

    @field_validator("expected_delivery_date")
    @classmethod
    def expected_delivery_date_not_past(cls, value: date) -> date:
        if value < datetime.now(BUSINESS_TZ).date():
            raise ValueError("A data prevista de entrega não pode estar no passado")
        return value

    @field_validator("items")
    @classmethod
    def items_without_repeated_product(
        cls, value: list[PurchaseItemCreate]
    ) -> list[PurchaseItemCreate]:
        seen_products = set()
        for item in value:
            if item.product_public_id in seen_products:
                raise ValueError("O mesmo produto aparece mais de uma vez na compra")
            seen_products.add(item.product_public_id)
        return value


class PurchasePartStatusUpdate(SQLModel):
    status: Literal[PurchaseStatus.ENTREGUE, PurchaseStatus.CANCELADA]


class PurchaseProductRead(PurchaseProductBase):
    product_public_id: UUID


class PurchasePartRead(SQLModel):
    public_id: UUID
    farmer_public_id: UUID
    status: PurchaseStatus
    closed_at: datetime | None
    purchase_products: list[PurchaseProductRead]


class PurchaseRead(PurchaseBase):
    public_id: UUID
    apartment_public_id: UUID
    status: PurchaseStatus
    created_at: datetime
    closed_at: datetime | None
    purchase_parts: list[PurchasePartRead]
