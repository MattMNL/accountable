import json
import re
import time
from collections.abc import Iterator
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import select

from accountable import auth, db, local_auth
from accountable.main import app
from tests.conftest import THIS_COMPUTER
from tests.helpers import ok

PROJECT = "https://project.supabase.example"


def api_routes() -> list[tuple[str, str]]:
    """Every API route but /api/config, from the app's own description of its API, with 1 for
    each ID in its path.
    """
    found = []
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/api") and path != "/api/config":
            found += [(method.upper(), re.sub(r"\{\w+\}", "1", path)) for method in operations]
    return found


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def other_key_token() -> str:
    claims = jwt.decode(local_auth.access_token(), options={"verify_signature": False})
    return jwt.encode(claims, ec.generate_private_key(ec.SECP256R1()), algorithm="ES256")


def test_every_api_route_but_config_refuses_a_request_without_a_token(signed_out: TestClient) -> None:
    routes = api_routes()
    assert len(routes) >= 25
    for method, path in routes:
        reply = signed_out.request(method, path, json={})
        assert reply.status_code == 401, (method, path)
        assert reply.json() == {"detail": "Sign in to continue.", "code": {"code": "signed_out"}}
        assert reply.headers["www-authenticate"] == "Bearer"


BAD_TOKENS = {
    "expired": lambda: local_auth.access_token(now=int(time.time()) - 7200),
    "badly signed": other_key_token,
    "for another audience": lambda: local_auth.access_token(aud="someone-else"),
    "from another issuer": lambda: local_auth.access_token(iss="https://elsewhere.example/auth/v1"),
    "not a token at all": lambda: "not-a-token",
    "signed with a shared secret": lambda: jwt.encode(
        jwt.decode(local_auth.access_token(), options={"verify_signature": False}), "a-shared-secret-of-32-bytes!!!!!"
    ),
    "an anonymous visitor's": lambda: local_auth.access_token(is_anonymous=True),
    "not a signed-in person's": lambda: local_auth.access_token(role="anon"),
    "without a subject": lambda: local_auth.access_token(sub=None),
}


@pytest.mark.parametrize("kind", BAD_TOKENS)
def test_every_api_route_refuses_a_bad_token(signed_out: TestClient, kind: str) -> None:
    token = BAD_TOKENS[kind]()
    for method, path in api_routes():
        assert signed_out.request(method, path, json={}, headers=bearer(token)).status_code == 401, (kind, path)


def test_config_answers_while_signed_out(signed_out: TestClient) -> None:
    assert ok(signed_out.get("/api/config")) == {"mode": "local", "supabase_url": None, "publishable_key": None}


def test_a_valid_token_signs_the_person_in_and_saves_them(signed_out: TestClient) -> None:
    token = local_auth.access_token(sub="11111111-2222-4333-8444-555555555555", user_metadata={"display_name": "Dana"})
    assert signed_out.get("/api/contacts", headers=bearer(token)).status_code == 200
    with db.read() as conn:
        row = conn.execute(select(db.users).where(db.users.c.id == "11111111-2222-4333-8444-555555555555")).one()
    assert (row.email, row.name) == (local_auth.TEST_USER_EMAIL, "Dana")


def test_a_change_of_name_or_email_is_saved(signed_out: TestClient) -> None:
    person = "11111111-2222-4333-8444-555555555555"
    signed_out.get("/api/meta", headers=bearer(local_auth.access_token(sub=person, email="lee@northwind.example")))
    signed_out.get(
        "/api/meta",
        headers=bearer(local_auth.access_token(sub=person, email="lee.park@northwind.example", user_metadata={})),
    )
    with db.read() as conn:
        row = conn.execute(select(db.users).where(db.users.c.id == person)).one()
    assert (row.email, row.name) == ("lee.park@northwind.example", "lee.park")


def test_who_did_it_comes_from_the_token_never_from_the_request(client: TestClient) -> None:
    body = {"name": "Halcyon Bank", "created_by": "someone-else", "created_by_name": "Someone Else"}
    org = ok(client.post("/api/organizations", json=body, headers={"X-User": "someone-else"}), 201)
    assert (org["created_by_name"], org["updated_by_name"]) == ("Test User", "Test User")


# --- Supabase mode: the keys Supabase publishes -------------------------------------------


@pytest.fixture
def supabase_mode(monkeypatch: pytest.MonkeyPatch) -> Iterator[ec.EllipticCurvePrivateKey]:
    """Supabase mode, with Supabase's published keys served from here. The data stays in the
    test's own SQLite file.
    """
    key = ec.generate_private_key(ec.SECP256R1())
    published = json.loads(ECAlgorithm.to_jwk(key.public_key()))
    published.update({"kid": "supabase-key", "alg": "ES256", "use": "sig"})

    def fetch_data(self: jwt.PyJWKClient) -> Any:
        return {"keys": [published]}

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", fetch_data)
    for name, value in {
        "ACCOUNTABLE_MODE": "supabase",
        "DATABASE_URL": "postgresql://postgres@db.example.invalid/postgres",
        "SUPABASE_URL": PROJECT,
        "SUPABASE_PUBLISHABLE_KEY": "publishable-for-tests",
    }.items():
        monkeypatch.setenv(name, value)
    auth._key_set.cache_clear()
    yield key
    auth._key_set.cache_clear()


def supabase_token(key: ec.EllipticCurvePrivateKey, **changes: Any) -> str:
    now = int(time.time())
    claims = {
        "iss": f"{PROJECT}/auth/v1",
        "sub": "22222222-3333-4444-8555-666666666666",
        "aud": "authenticated",
        "iat": now,
        "exp": now + 3600,
        "email": "sam.reyes@northwind.example",
        "role": "authenticated",
        "user_metadata": {},
        "is_anonymous": False,
        **changes,
    }
    return jwt.encode(claims, key, algorithm="ES256", headers={"kid": "supabase-key"})


@pytest.fixture
def supabase_client(supabase_mode: ec.EllipticCurvePrivateKey, database: object) -> Iterator[TestClient]:
    # Not started, as starting would migrate Postgres: the test's file is already migrated.
    yield TestClient(app, base_url="http://localhost", client=THIS_COMPUTER)


def test_supabase_tokens_are_checked_against_its_published_keys(
    supabase_mode: ec.EllipticCurvePrivateKey, supabase_client: TestClient
) -> None:
    token = supabase_token(supabase_mode)
    org = ok(supabase_client.post("/api/organizations", json={"name": "Halcyon Bank"}, headers=bearer(token)), 201)
    # No display name, so the part of the email before the @ (detail 26).
    assert org["created_by_name"] == "sam.reyes"
    assert ok(supabase_client.get("/api/config")) == {
        "mode": "supabase",
        "supabase_url": PROJECT,
        "publishable_key": "publishable-for-tests",
    }


@pytest.mark.parametrize(
    "changes",
    [
        {"iss": local_auth.ISSUER},
        {"iss": "https://other.supabase.example/auth/v1"},
        {"aud": "anon"},
        {"exp": int(time.time()) - 60},
    ],
)
def test_supabase_mode_refuses_tokens_for_anything_else(
    supabase_mode: ec.EllipticCurvePrivateKey, supabase_client: TestClient, changes: dict[str, Any]
) -> None:
    token = supabase_token(supabase_mode, **changes)
    assert supabase_client.get("/api/contacts", headers=bearer(token)).status_code == 401


def test_supabase_mode_refuses_a_local_token(supabase_client: TestClient) -> None:
    assert supabase_client.get("/api/contacts", headers=bearer(local_auth.access_token())).status_code == 401


def test_the_published_keys_are_fetched_once_not_on_each_request(
    supabase_mode: ec.EllipticCurvePrivateKey, supabase_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[str] = []
    fetch = jwt.PyJWKClient.fetch_data
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda self: calls.append(self.uri) or fetch(self))
    for _ in range(3):
        supabase_client.get("/api/meta", headers=bearer(supabase_token(supabase_mode)))
    assert calls == [f"{PROJECT}/auth/v1/.well-known/jwks.json"]


def test_when_supabase_s_keys_cant_be_fetched_the_api_says_so(
    supabase_mode: ec.EllipticCurvePrivateKey, supabase_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def unreachable(self: jwt.PyJWKClient) -> Any:
        raise jwt.PyJWKClientConnectionError("Fail to fetch data from the url")

    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", unreachable)
    reply = supabase_client.get("/api/contacts", headers=bearer(supabase_token(supabase_mode)))
    assert reply.status_code == 503
    assert "can't reach Supabase" in reply.json()["detail"]
