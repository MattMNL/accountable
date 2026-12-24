"""Local mode's sign-in, for `npm run dev:local`, ui-check and the tests (AUTH-6, Decision 30).

It answers the few Supabase Auth endpoints the browser's supabase-js uses, the way Supabase
does, for one built-in test user. So the frontend signs in the same way in both modes, and no
test ever needs Supabase or anyone's real password. Its tokens are signed with a key made when
the app starts, so a restart signs everyone out. The end-to-end tests pass a seed for the key
instead, made fresh for each run and never saved, so their session lasts through a restart.
"""

import hashlib
import os
import time
import uuid
from datetime import UTC, datetime
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import JSONResponse

from accountable import errors, settings
from accountable.errors import NotFound

ISSUER = "accountable-local"
KEY_ID = "accountable-local"
ALGORITHM = "ES256"
ACCESS_SECONDS = 3600
REFRESH_SECONDS = 30 * 24 * 3600
REFRESH_AUDIENCE = "accountable-local-refresh"

# The test user. The password is a plain word, written in the spec, not a secret.
TEST_USER_ID = "00000000-0000-4000-8000-000000000001"
TEST_USER_EMAIL = "test@example.com"
TEST_USER_NAME = "Test User"
TEST_PASSWORD = "accountable"

KEY_SEED_SETTING = "ACCOUNTABLE_LOCAL_KEY_SEED"

_key: ec.EllipticCurvePrivateKey | None = None


def _derive_key(seed: str) -> ec.EllipticCurvePrivateKey:
    curve = ec.SECP256R1()
    # P-256's group order: any number from 1 to one less than it is a private key.
    order = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551
    number = int.from_bytes(hashlib.sha256(seed.encode()).digest()) % (order - 1) + 1
    return ec.derive_private_key(number, curve)


def signing_key() -> ec.EllipticCurvePrivateKey:
    """The key local tokens are signed with, made on first use."""
    global _key
    if _key is None:
        seed = os.environ.get(KEY_SEED_SETTING, "").strip()
        _key = _derive_key(seed) if seed else ec.generate_private_key(ec.SECP256R1())
    return _key


def new_key() -> None:
    """Forgets the key, so the next token is signed with a new one, as at each start."""
    global _key
    _key = None


def public_key() -> ec.EllipticCurvePublicKey:
    return signing_key().public_key()


def _timestamp(seconds: int) -> str:
    return datetime.fromtimestamp(seconds, UTC).isoformat().replace("+00:00", "Z")


def user_json() -> dict[str, Any]:
    """The test user as Supabase Auth describes a user."""
    return {
        "id": TEST_USER_ID,
        "aud": "authenticated",
        "role": "authenticated",
        "email": TEST_USER_EMAIL,
        "email_confirmed_at": "2026-01-01T00:00:00Z",
        "phone": "",
        "app_metadata": {"provider": "email", "providers": ["email"]},
        "user_metadata": {"display_name": TEST_USER_NAME},
        "identities": [],
        "created_at": "2026-01-01T00:00:00Z",
        "updated_at": "2026-01-01T00:00:00Z",
        "is_anonymous": False,
    }


def access_token(*, now: int | None = None, lifetime: int = ACCESS_SECONDS, **changes: Any) -> str:
    """A token like the ones Supabase signs for the test user. `changes` replace or add claims."""
    issued = int(time.time()) if now is None else now
    claims: dict[str, Any] = {
        "iss": ISSUER,
        "sub": TEST_USER_ID,
        "aud": "authenticated",
        "iat": issued,
        "exp": issued + lifetime,
        "email": TEST_USER_EMAIL,
        "phone": "",
        "role": "authenticated",
        "app_metadata": {"provider": "email", "providers": ["email"]},
        "user_metadata": {"display_name": TEST_USER_NAME},
        "aal": "aal1",
        "session_id": str(uuid.uuid4()),
        "is_anonymous": False,
        **changes,
    }
    return jwt.encode(claims, signing_key(), algorithm=ALGORITHM, headers={"kid": KEY_ID})


def _refresh_token(now: int) -> str:
    claims = {"iss": ISSUER, "sub": TEST_USER_ID, "aud": REFRESH_AUDIENCE, "iat": now, "exp": now + REFRESH_SECONDS}
    return jwt.encode(claims, signing_key(), algorithm=ALGORITHM, headers={"kid": KEY_ID})


def session() -> dict[str, Any]:
    """A new session for the test user, as Supabase's token endpoint returns one."""
    now = int(time.time())
    return {
        "access_token": access_token(now=now),
        "token_type": "bearer",
        "expires_in": ACCESS_SECONDS,
        "expires_at": now + ACCESS_SECONDS,
        "refresh_token": _refresh_token(now),
        "user": {**user_json(), "last_sign_in_at": _timestamp(now)},
    }


def _is_valid_refresh_token(token: str) -> bool:
    try:
        claims = jwt.decode(token, public_key(), algorithms=[ALGORITHM], audience=REFRESH_AUDIENCE, issuer=ISSUER)
    except jwt.PyJWTError:
        return False
    return claims.get("sub") == TEST_USER_ID


# --- The endpoints supabase-js calls --------------------------------------------------------

# Supabase Auth's error replies carry their version, so supabase-js reads `code` from them.
API_VERSION_HEADERS = {"X-Supabase-Api-Version": "2024-01-01"}


def auth_error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"code": code, "message": message}, headers=API_VERSION_HEADERS)


def require_local_mode() -> None:
    """These endpoints exist only in local mode. In Supabase mode the browser signs in with Supabase."""
    if not settings.get().is_local:
        raise NotFound(errors.PAGE_NOT_FOUND)


router = APIRouter(prefix="/auth/v1", tags=["local sign-in"], dependencies=[Depends(require_local_mode)])


async def _body(request: Request) -> dict[str, Any]:
    try:
        body = await request.json()
    except ValueError:
        return {}
    return body if isinstance(body, dict) else {}


@router.post("/token")
async def token(request: Request, grant_type: str = Query("")) -> JSONResponse:
    """Signs in with the test user's email and password, or refreshes a session."""
    body = await _body(request)
    if grant_type == "password":
        email = str(body.get("email") or "").strip().lower()
        if email != TEST_USER_EMAIL or body.get("password") != TEST_PASSWORD:
            return auth_error(400, "invalid_credentials", "Invalid login credentials")
        return JSONResponse(session())
    if grant_type == "refresh_token":
        if not _is_valid_refresh_token(str(body.get("refresh_token") or "")):
            return auth_error(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found")
        return JSONResponse(session())
    return auth_error(400, "validation_failed", "Unsupported grant type")


@router.get("/user")
def user(request: Request) -> JSONResponse:
    """The signed-in user, for a valid access token."""
    header = request.headers.get("authorization", "")
    scheme, _, credentials = header.partition(" ")
    try:
        jwt.decode(credentials, public_key(), algorithms=[ALGORITHM], audience="authenticated", issuer=ISSUER)
    except jwt.PyJWTError:
        return auth_error(401, "bad_jwt", "invalid JWT: unable to parse or verify signature")
    if scheme.lower() != "bearer":
        return auth_error(401, "no_authorization", "This endpoint requires a Bearer token")
    return JSONResponse(user_json())


@router.post("/logout", status_code=204)
def logout() -> Response:
    """Signing out keeps nothing on the server here: the browser forgets its session."""
    return Response(status_code=204)
