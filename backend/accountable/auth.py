"""Who a request comes from (AUTH-3, Decision 29).

Every API route but `/api/config` depends on `current_user`. It reads the Bearer token, checks
its signature, expiry, audience and issuer, and takes the person from it, never from anything
else in the request. Supabase signs tokens with an asymmetric key and publishes the public
half, which is fetched once and kept, so checking a token needs no call to Supabase. In local
mode, the key is local_auth's.
"""

from functools import cache
from typing import Annotated, Any

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from accountable import local_auth, settings, users
from accountable.users import User

AUDIENCE = "authenticated"
# Asymmetric keys only. A token signed with a shared secret is refused, whatever its claims.
ALGORITHMS = ["ES256", "RS256"]
REQUIRED_CLAIMS = ["exp", "iat", "sub", "aud", "iss"]


class Unauthorized(Exception):
    """No token, or one that isn't valid: main.py answers 401."""

    def __init__(self, reason: str = "No token was sent.") -> None:
        super().__init__(reason)


class SignInUnavailable(Exception):
    """Supabase's public keys couldn't be fetched, so no token can be checked: main.py answers 503."""


def issuer(supabase_url: str) -> str:
    return f"{supabase_url}/auth/v1"


def keys_url(supabase_url: str) -> str:
    return f"{supabase_url}/auth/v1/.well-known/jwks.json"


@cache
def _key_set(url: str) -> jwt.PyJWKClient:
    # Keeps the keys it has fetched, and fetches again only for a key it hasn't seen.
    return jwt.PyJWKClient(url, cache_keys=True, timeout=10)


def _key_and_issuer(token: str, current: settings.Settings) -> tuple[Any, str]:
    if current.is_local:
        return local_auth.public_key(), local_auth.ISSUER
    assert current.supabase_url is not None
    try:
        signing_key = _key_set(keys_url(current.supabase_url)).get_signing_key_from_jwt(token)
    except jwt.PyJWKClientConnectionError as error:
        raise SignInUnavailable(str(error)) from error
    except (jwt.PyJWKClientError, jwt.PyJWTError) as error:
        raise Unauthorized(str(error)) from error
    return signing_key.key, issuer(current.supabase_url)


def verify(token: str) -> dict[str, Any]:
    """The token's claims, once its signature, expiry, audience and issuer are checked."""
    key, expected_issuer = _key_and_issuer(token, settings.get())
    try:
        claims: dict[str, Any] = jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience=AUDIENCE,
            issuer=expected_issuer,
            options={"require": REQUIRED_CLAIMS},
        )
    except jwt.PyJWTError as error:
        raise Unauthorized(str(error)) from error
    # Supabase can sign in anonymous visitors, with the same audience. They're no one on the team.
    if claims.get("role") != "authenticated" or claims.get("is_anonymous") is True:
        raise Unauthorized("The token isn't a signed-in person's.")
    subject = claims.get("sub")
    if not isinstance(subject, str) or not 0 < len(subject) <= 36:
        raise Unauthorized("The token's subject isn't a user ID.")
    return claims


_bearer = HTTPBearer(auto_error=False)


def current_user(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]) -> User:
    """The signed-in person, saved in the users table so records can name them (WHO-1)."""
    if credentials is None:
        raise Unauthorized()
    user = users.from_claims(verify(credentials.credentials))
    users.remember(user)
    return user


CurrentUser = Annotated[User, Depends(current_user)]
"""A route's parameter for the signed-in person."""
