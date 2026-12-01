from datetime import UTC, datetime
from uuid import UUID, uuid4

from src.models.user import User
from src.models.user_picture import UserPicture
from src.repository.user_picture_repository import UserPictureRepository
from src.services.exceptions import ProfilePictureNotFoundError
from src.services.picture_rules import check_picture, etag_of, versioned_url


def profile_picture_url(public_id: UUID, etag: str) -> str:
    return versioned_url(f"/api/profiles/pictures/{public_id}", etag)


class UserPictureService:
    def __init__(self, pictures: UserPictureRepository):
        self.pictures = pictures

    def save_picture(self, user: User, data: bytes, content_type: str | None) -> User:
        detected = check_picture(data, content_type)
        etag = etag_of(data)
        # trava o usuário, para dois envios não criarem duas fotos
        self.pictures.lock_user(user.id)
        picture = self.pictures.get_by_user_id(user.id)
        if picture is None:
            picture = UserPicture(user_id=user.id)
        # endereço novo a cada envio, e o antigo passa a responder 404
        picture.public_id = uuid4()
        picture.data = data
        picture.content_type = detected
        picture.etag = etag
        picture.updated_at = datetime.now(UTC)
        user.picture_url = profile_picture_url(picture.public_id, etag)
        return self.pictures.save(picture, user)

    def delete_picture(self, user: User) -> User:
        self.pictures.lock_user(user.id)
        picture = self.pictures.get_by_user_id(user.id)
        user.picture_url = None
        return self.pictures.delete(picture, user)

    def get_picture(self, public_id: UUID) -> UserPicture:
        found = self.pictures.get_with_user(public_id)
        if found is None:
            raise ProfilePictureNotFoundError
        picture, user = found
        # um link externo colado depois substitui a foto guardada
        if user.picture_url != profile_picture_url(picture.public_id, picture.etag):
            raise ProfilePictureNotFoundError
        return picture
