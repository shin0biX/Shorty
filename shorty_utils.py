"""Shared Shorty code and password helpers."""
from __future__ import annotations

import hashlib
import hmac
import re
import secrets

BASE62_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
_BASE62_MAP = {char: index for index, char in enumerate(BASE62_ALPHABET)}
_ALIAS_RE = re.compile(r"^[A-Za-z0-9_-]{3,64}$")
_CODE_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_RESERVED_CODES = {
    "assets", "shorten-link", "unlock", "analytics", "docs", "redoc",
    "openapi.json", "favicon.svg", "robots.txt",
}


def encode_base62(value: int) -> str:
    if value <= 0:
        raise ValueError("Base62 values must be positive")
    digits = []
    while value:
        value, remainder = divmod(value, 62)
        digits.append(BASE62_ALPHABET[remainder])
    return "".join(reversed(digits))


def decode_base62(code: str) -> int:
    if not isinstance(code, str) or not code or len(code) > 64 or any(char not in _BASE62_MAP for char in code):
        raise ValueError("Invalid short code")
    value = 0
    for char in code:
        value = value * 62 + _BASE62_MAP[char]
        if value > 2**63 - 1:
            raise ValueError("Short code is too large")
    return value


def is_reserved_code(code: str) -> bool:
    return code.lower() in _RESERVED_CODES


def is_valid_short_code(code: str) -> bool:
    return isinstance(code, str) and _CODE_RE.fullmatch(code) is not None


def generate_short_code(length: int = 8) -> str:
    return "".join(secrets.choice(BASE62_ALPHABET) for _ in range(length))


def normalize_alias(alias: str | None) -> str | None:
    if alias is None:
        return None
    cleaned = alias.strip()
    if not cleaned:
        return None
    if not _ALIAS_RE.fullmatch(cleaned) or cleaned.lower() in _RESERVED_CODES:
        raise ValueError(
            "Alias must be 3-64 characters using letters, numbers, hyphens, or underscores, "
            "and cannot use a reserved name"
        )
    return cleaned


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=2**14,
        r=8,
        p=1,
        dklen=32,
    )
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if stored_hash.startswith("scrypt$"):
        try:
            _, salt_hex, digest_hex = stored_hash.split("$", 2)
            digest = hashlib.scrypt(
                password.encode("utf-8"),
                salt=bytes.fromhex(salt_hex),
                n=2**14,
                r=8,
                p=1,
                dklen=32,
            )
            return hmac.compare_digest(digest.hex(), digest_hex)
        except (ValueError, TypeError):
            return False
    # Existing databases used bare SHA-256. Verify for compatibility and let
    # the unlock endpoint upgrade the row after a successful login.
    legacy = hashlib.sha256(password.encode("utf-8")).hexdigest()
    return hmac.compare_digest(legacy, stored_hash)
