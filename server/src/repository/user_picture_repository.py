from uuid import UUID

from sqlmodel import Session, select

from src.models.user import User
from src.models.user_picture import UserPicture


class UserPictureRepository:
    def __init__(self, session: Session):
        self.session = session

    def lock_user(self, user_id: int) -> None:
        statement = select(User.id).where(User.id == user_id)
        self.session.exec(statement.with_for_update()).first()

    def get_by_user_id(self, user_id: int) -> UserPicture | None:
        statement = select(UserPicture).where(UserPicture.user_id == user_id)
        return self.session.exec(statement).first()

    def get_with_user(self, public_id: UUID) -> tuple[UserPicture, User] | None:
        statement = (
            select(UserPicture, User)
            .join(User, User.id == UserPicture.user_id)
            .where(UserPicture.public_id == public_id)
        )
        row = self.session.exec(statement).first()
        return None if row is None else (row[0], row[1])

    def save(self, picture: UserPicture, user: User) -> User:
        self.session.add(picture)
        self.session.add(user)
        self.session.commit()
        self.session.refresh(user)
        return user

    def delete(self, picture: UserPicture | None, user: User) -> User:
        if picture is not None:
            self.session.delete(picture)
        self.session.add(user)
        self.session.commit()
        self.session.refresh(user)
        return user
