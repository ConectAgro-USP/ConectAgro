from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status

from src.api.deps import (
    CurrentUser,
    ProfileServiceDep,
    UserPictureServiceDep,
    get_current_user,
)
from src.api.picture_body import (
    PICTURE_TOO_LARGE,
    UNSUPPORTED_PICTURE_TYPE,
    PictureBody,
    declared_media_type,
    picture_response,
)
from src.api.rate_limits import limit_profile_picture_uploads, limit_profile_requests
from src.models.profile import (
    ApartmentCreate,
    ApartmentPreview,
    BuyerCreate,
    Cnpj,
    FarmerCreate,
    ProfileRead,
    ProfileUpdate,
)
from src.services.exceptions import (
    ApartmentNotFoundError,
    CepNotFoundError,
    CepWithoutCoordinatesError,
    CnpjNotActiveError,
    CnpjNotFoundError,
    CpfAlreadyRegisteredError,
    ExternalServiceError,
    FieldNotInProfileError,
    InvalidCepError,
    InvalidCnpjError,
    PictureTooLargeError,
    ProfileAlreadyExistsError,
    ProfilePictureNotFoundError,
    RateLimitedError,
    UnsupportedPictureTypeError,
)

router = APIRouter(prefix="/profiles", tags=["profiles"])

HTTP_ERRORS = {
    ProfileAlreadyExistsError: (status.HTTP_409_CONFLICT, "Você já tem um perfil"),
    CpfAlreadyRegisteredError: (status.HTTP_409_CONFLICT, "CPF já cadastrado"),
    ApartmentNotFoundError: (status.HTTP_422_UNPROCESSABLE_CONTENT, "Prédio não encontrado"),
    InvalidCepError: (status.HTTP_422_UNPROCESSABLE_CONTENT, "CEP inválido"),
    CepNotFoundError: (status.HTTP_422_UNPROCESSABLE_CONTENT, "CEP não encontrado"),
    CepWithoutCoordinatesError: (
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "Não conseguimos localizar este CEP no mapa. Informe um CEP próximo, como o de uma "
        "rua vizinha, ou o CEP geral da sua cidade, que termina em 000",
    ),
    ExternalServiceError: (
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "Não foi possível consultar o CEP ou o CNPJ agora. Tente novamente mais tarde",
    ),
    InvalidCnpjError: (status.HTTP_422_UNPROCESSABLE_CONTENT, "CNPJ inválido"),
    CnpjNotFoundError: (status.HTTP_422_UNPROCESSABLE_CONTENT, "CNPJ não encontrado"),
    CnpjNotActiveError: (status.HTTP_422_UNPROCESSABLE_CONTENT, "CNPJ não está ativo"),
    RateLimitedError: (
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "Não foi possível consultar o CNPJ agora. Tente novamente mais tarde",
    ),
}
PROFILE_ERRORS = tuple(HTTP_ERRORS.keys())


def http_error(error: Exception) -> HTTPException:
    # o erro pode ser subclasse de um mapeado, como o do prazo esgotado
    mapped = next(kind for kind in type(error).__mro__ if kind in HTTP_ERRORS)
    status_code, message = HTTP_ERRORS[mapped]
    return HTTPException(status_code, message)


# def e não async, para o FastAPI rodar o banco e as APIs externas no threadpool
@router.post(
    "/farmer",
    status_code=status.HTTP_201_CREATED,
    response_model=ProfileRead,
    dependencies=[Depends(limit_profile_requests)],
)
def create_farmer_profile(
    farmer_in: FarmerCreate, current_user: CurrentUser, profile_service: ProfileServiceDep
):
    try:
        return profile_service.create_farmer(current_user, farmer_in)
    except PROFILE_ERRORS as error:
        raise http_error(error) from None


@router.get(
    "/apartment/preview",
    response_model=ApartmentPreview,
    dependencies=[Depends(get_current_user), Depends(limit_profile_requests)],
)
def preview_apartment_profile(cnpj: Cnpj, profile_service: ProfileServiceDep):
    try:
        return profile_service.preview_apartment(cnpj)
    except PROFILE_ERRORS as error:
        raise http_error(error) from None


@router.post(
    "/apartment",
    status_code=status.HTTP_201_CREATED,
    response_model=ProfileRead,
    dependencies=[Depends(limit_profile_requests)],
)
def create_apartment_profile(
    apartment_in: ApartmentCreate, current_user: CurrentUser, profile_service: ProfileServiceDep
):
    try:
        return profile_service.create_apartment(current_user, apartment_in)
    except PROFILE_ERRORS as error:
        raise http_error(error) from None


@router.post(
    "/buyer",
    status_code=status.HTTP_201_CREATED,
    response_model=ProfileRead,
    dependencies=[Depends(limit_profile_requests)],
)
def create_buyer_profile(
    buyer_in: BuyerCreate, current_user: CurrentUser, profile_service: ProfileServiceDep
):
    try:
        return profile_service.create_buyer(current_user, buyer_in)
    except PROFILE_ERRORS as error:
        raise http_error(error) from None


@router.get("/me", response_model=ProfileRead)
def read_my_profile(current_user: CurrentUser, profile_service: ProfileServiceDep):
    return profile_service.get_profile(current_user)


@router.patch("/me", response_model=ProfileRead, dependencies=[Depends(limit_profile_requests)])
def update_my_profile(
    changes: ProfileUpdate, current_user: CurrentUser, profile_service: ProfileServiceDep
):
    try:
        return profile_service.update_profile(current_user, changes)
    except FieldNotInProfileError as error:
        message = f"O campo {error} não faz parte do seu perfil"
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, message) from None
    except PROFILE_ERRORS as error:
        raise http_error(error) from None


@router.post(
    "/me/picture",
    response_model=ProfileRead,
    dependencies=[Depends(limit_profile_picture_uploads)],
)
def upload_my_picture(
    current_user: CurrentUser,
    data: PictureBody,
    picture_service: UserPictureServiceDep,
    profile_service: ProfileServiceDep,
    content_type: Annotated[str | None, Header()] = None,
):
    try:
        user = picture_service.save_picture(current_user, data, declared_media_type(content_type))
    except PictureTooLargeError:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, PICTURE_TOO_LARGE) from None
    except UnsupportedPictureTypeError:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, UNSUPPORTED_PICTURE_TYPE
        ) from None
    return profile_service.get_profile(user)


@router.delete("/me/picture", response_model=ProfileRead)
def delete_my_picture(
    current_user: CurrentUser,
    picture_service: UserPictureServiceDep,
    profile_service: ProfileServiceDep,
):
    return profile_service.get_profile(picture_service.delete_picture(current_user))


@router.get("/pictures/{public_id}", response_class=Response)
def get_profile_picture(
    public_id: UUID,
    picture_service: UserPictureServiceDep,
    if_none_match: Annotated[str | None, Header()] = None,
) -> Response:
    try:
        picture = picture_service.get_picture(public_id)
    except ProfilePictureNotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Foto não encontrada") from None
    return picture_response(picture, if_none_match)
