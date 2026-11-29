from collections.abc import Generator

import pytest
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from src.models.user_picture import UserPicture
from tests.helpers import add_user

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def add_picture(session: Session, user_id: int) -> UserPicture:
    picture = UserPicture(user_id=user_id, data=PNG, content_type="image/png", etag="abc")
    session.add(picture)
    session.commit()
    return picture


@pytest.fixture
def enforced_foreign_keys(session: Session) -> Generator[None, None, None]:
    # o SQLite só aplica o ON DELETE CASCADE com esta opção ligada
    connection = session.connection()
    connection.exec_driver_sql("PRAGMA foreign_keys=ON")
    yield
    session.rollback()
    session.connection().exec_driver_sql("PRAGMA foreign_keys=OFF")


def test_user_picture_is_unique_per_user(session: Session):
    user = add_user(session, "ana@example.com")
    add_picture(session, user.id)

    with pytest.raises(IntegrityError):
        add_picture(session, user.id)


@pytest.mark.usefixtures("enforced_foreign_keys")
def test_user_picture_goes_with_its_user(session: Session):
    user = add_user(session, "ana@example.com")
    other = add_user(session, "bia@example.com")
    add_picture(session, user.id)
    kept = add_picture(session, other.id)

    session.delete(user)
    session.commit()

    assert [picture.user_id for picture in session.exec(select(UserPicture))] == [kept.user_id]
