from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, LargeBinary
from sqlmodel import Field, SQLModel


class UserPicture(SQLModel, table=True):
    # fora de users, que é lida a cada requisição
    __tablename__ = "user_pictures"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", unique=True, ondelete="CASCADE")
    public_id: UUID = Field(default_factory=uuid4, unique=True, index=True)
    data: bytes = Field(sa_type=LargeBinary)
    content_type: str = Field(max_length=20)
    etag: str = Field(max_length=64)
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(UTC), sa_type=DateTime(timezone=True)
    )
