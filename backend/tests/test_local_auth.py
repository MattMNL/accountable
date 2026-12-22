import pytest
from fastapi.testclient import TestClient

from accountable import local_auth, settings
from accountable.main import app
from tests.conftest import THIS_COMPUTER
from tests.helpers import ok


def sign_in(client: TestClient, email: str = local_auth.TEST_USER_EMAIL, password: str = local_auth.TEST_PASSWORD):
    return client.post("/auth/v1/token", params={"grant_type": "password"}, json={"email": email, "password": password})


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_the_test_user_signs_in_with_the_local_password(signed_out: TestClient) -> None:
    session = ok(sign_in(signed_out, email="Test@Example.com"))
    assert session["token_type"] == "bearer"
    assert session["expires_in"] == 3600
    assert session["user"]["email"] == local_auth.TEST_USER_EMAIL
    assert session["user"]["user_metadata"] == {"display_name": "Test User"}
    org = ok(
        signed_out.post("/api/organizations", json={"name": "Halcyon Bank"}, headers=bearer(session["access_token"])),
        201,
    )
    assert org["created_by_name"] == "Test User"


@pytest.mark.parametrize(
    ("email", "password"),
    [(local_auth.TEST_USER_EMAIL, "wrong"), ("someone@example.com", local_auth.TEST_PASSWORD), ("", "")],
)
def test_anyone_else_is_refused_as_supabase_refuses_them(signed_out: TestClient, email: str, password: str) -> None:
    reply = sign_in(signed_out, email, password)
    assert reply.status_code == 400
    assert reply.json() == {"code": "invalid_credentials", "message": "Invalid login credentials"}
    assert reply.headers["x-supabase-api-version"] == "2024-01-01"


def test_a_session_is_refreshed_and_a_bad_refresh_token_refused(signed_out: TestClient) -> None:
    first = ok(sign_in(signed_out))
    refreshed = ok(
        signed_out.post(
            "/auth/v1/token", params={"grant_type": "refresh_token"}, json={"refresh_token": first["refresh_token"]}
        )
    )
    assert signed_out.get("/api/meta", headers=bearer(refreshed["access_token"])).status_code == 200
    # An access token isn't a refresh token.
    reply = signed_out.post(
        "/auth/v1/token", params={"grant_type": "refresh_token"}, json={"refresh_token": first["access_token"]}
    )
    assert reply.status_code == 400
    assert reply.json()["code"] == "refresh_token_not_found"
    assert signed_out.post("/auth/v1/token", params={"grant_type": "magic"}, json={}).status_code == 400


def test_the_user_endpoint_and_signing_out(signed_out: TestClient, token: str) -> None:
    assert ok(signed_out.get("/auth/v1/user", headers=bearer(token)))["id"] == local_auth.TEST_USER_ID
    assert signed_out.get("/auth/v1/user").status_code == 401
    assert signed_out.get("/auth/v1/user", headers={"Authorization": f"Token {token}"}).status_code == 401
    assert signed_out.post("/auth/v1/logout", params={"scope": "local"}, headers=bearer(token)).status_code == 204


def test_each_start_makes_a_new_key_so_everyone_signs_in_again(
    signed_out: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Without the end-to-end tests' seed, as `npm run dev:local` runs. The run's own key comes
    # back after the test.
    monkeypatch.delenv(local_auth.KEY_SEED_SETTING)
    monkeypatch.setattr(local_auth, "_key", None)
    before = local_auth.access_token()
    assert signed_out.get("/api/meta", headers=bearer(before)).status_code == 200
    with TestClient(app, base_url="http://localhost", client=THIS_COMPUTER):
        pass
    assert signed_out.get("/api/meta", headers=bearer(before)).status_code == 401


def test_local_mode_answers_only_this_computer(signed_out: TestClient, token: str) -> None:
    other = TestClient(app, base_url="http://localhost", client=("192.168.1.20", 50000))
    for path in ["/api/config", "/api/meta", "/auth/v1/user"]:
        reply = other.get(path, headers=bearer(token))
        assert reply.status_code == 403, path
        assert reply.text == "Local mode answers only this computer."
    assert ok(TestClient(app, base_url="http://localhost", client=("::1", 50000)).get("/api/config"))["mode"] == "local"


def test_local_mode_refuses_to_start_on_postgres(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://postgres@db.example.invalid/postgres")
    with pytest.raises(settings.UnsafeLocalMode), TestClient(app, base_url="http://localhost", client=THIS_COMPUTER):
        pass


def test_local_mode_refuses_to_start_on_render(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RENDER", "true")
    with pytest.raises(settings.UnsafeLocalMode), TestClient(app, base_url="http://localhost", client=THIS_COMPUTER):
        pass


def test_the_local_endpoints_dont_exist_in_supabase_mode(
    signed_out: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    for name, value in {
        "ACCOUNTABLE_MODE": "supabase",
        "DATABASE_URL": "postgresql://postgres@db.example.invalid/postgres",
        "SUPABASE_URL": "https://project.supabase.example",
        "SUPABASE_PUBLISHABLE_KEY": "publishable-for-tests",
    }.items():
        monkeypatch.setenv(name, value)
    assert sign_in(signed_out).status_code == 404
