from hashlib import sha256

from src.services.picture_rules import etag_of


def test_etag_is_the_sha256_hex_of_the_bytes():
    assert etag_of(b"foto") == sha256(b"foto").hexdigest()
