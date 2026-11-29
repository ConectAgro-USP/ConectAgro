# Reexportadas para as rotas tratarem os erros dos connectors sem importá-los
from src.connectors.exceptions import CepNotFoundError as CepNotFoundError
from src.connectors.exceptions import CnpjNotFoundError as CnpjNotFoundError
from src.connectors.exceptions import ExternalServiceError as ExternalServiceError
from src.connectors.exceptions import InvalidCepError as InvalidCepError
from src.connectors.exceptions import InvalidCnpjError as InvalidCnpjError
from src.connectors.exceptions import RateLimitedError as RateLimitedError


class EmailAlreadyRegisteredError(Exception):
    pass


class InvalidCredentialsError(Exception):
    pass


class GoogleLoginRejectedError(Exception):
    pass


class CepWithoutCoordinatesError(Exception):
    pass


class BuildingWithoutCoordinatesError(Exception):
    pass


class CnpjNotActiveError(Exception):
    pass


class ProfileAlreadyExistsError(Exception):
    pass


class CpfAlreadyRegisteredError(Exception):
    pass


class ApartmentNotFoundError(Exception):
    pass


class ResidentNotFoundError(Exception):
    pass


class FieldNotInProfileError(Exception):
    pass


class ProductNotFoundError(Exception):
    pass


class NotProductOwnerError(Exception):
    pass


class ProductHasPurchasesError(Exception):
    pass


class ProductUnitLockedError(Exception):
    pass


class ProductExpiredError(Exception):
    pass


class ProductUnavailableError(Exception):
    pass


class ProductPriceChangedError(Exception):
    pass


class ProductUnitChangedError(Exception):
    pass


class ProductOutOfStockError(Exception):
    pass


class PurchaseNotFoundError(Exception):
    pass


class PurchaseAccessDeniedError(Exception):
    pass


class PurchasePartClosedError(Exception):
    pass


class PurchaseAlreadyDeliveredError(Exception):
    pass


class PurchasePartNotDeliveredError(Exception):
    pass


class FarmerNotFoundError(Exception):
    pass


class ReviewNotFoundError(Exception):
    pass


class NotReviewAuthorError(Exception):
    pass


class ReviewAlreadyExistsError(Exception):
    pass


class InterestAlreadyExistsError(Exception):
    pass


class InterestNotFoundError(Exception):
    pass


class InterestInPurchaseError(Exception):
    pass


class NotInterestOwnerDeleteError(Exception):
    pass


class NotInterestOwnerUpdateError(Exception):
    pass


class ProductPictureNotFoundError(Exception):
    pass


class ProfilePictureNotFoundError(Exception):
    pass


class PictureTooLargeError(Exception):
    pass


class UnsupportedPictureTypeError(Exception):
    pass


class BuildingNameTooShortError(Exception):
    pass
