from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from accountable import static
from accountable.main import create_app
from tests.conftest import THIS_COMPUTER

PAGE = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def built(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, token: str) -> TestClient:
    """The app as `npm start` runs it, with a built frontend in its own folder."""
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(PAGE)
    (dist / "assets" / "index-abc123.js").write_text("console.info('app')")
    monkeypatch.setattr(static, "DIST", dist)
    app = create_app()
    return TestClient(
        app, base_url="http://localhost", client=THIS_COMPUTER, headers={"Authorization": f"Bearer {token}"}
    )


@pytest.mark.parametrize("path", ["/", "/deals", "/deals/12", "/contacts/3?tab=timeline", "/pipeline/"])
def test_a_page_address_gets_the_page(built: TestClient, path: str) -> None:
    reply = built.get(path)
    assert reply.status_code == 200
    assert reply.text == PAGE
    assert reply.headers["cache-control"] == "no-cache"


def test_an_asset_gets_the_asset(built: TestClient) -> None:
    reply = built.get("/assets/index-abc123.js")
    assert reply.status_code == 200
    assert reply.text == "console.info('app')"
    assert "javascript" in reply.headers["content-type"]


def test_the_browser_keeps_an_asset_for_a_year_but_never_a_missing_one(built: TestClient) -> None:
    reply = built.get("/assets/index-abc123.js")
    assert reply.headers["cache-control"] == "public, max-age=31536000, immutable"
    unchanged = built.get("/assets/index-abc123.js", headers={"If-None-Match": reply.headers["etag"]})
    assert unchanged.status_code == 304
    assert unchanged.headers["cache-control"] == "public, max-age=31536000, immutable"
    missing = built.get("/assets/missing.js")
    assert missing.status_code == 404
    assert "cache-control" not in missing.headers


def test_nothing_hides_the_api(built: TestClient) -> None:
    with built:
        assert built.get("/api/config").json()["mode"] == "local"
        assert built.get("/api/organizations").status_code == 200
        for path in ["/api/nothing-here", "/api", "/auth/v1/nothing", "/auth"]:
            reply = built.get(path)
            assert reply.status_code == 404, path
            assert reply.headers["content-type"] == "application/json", path
        assert built.post("/deals", json={}).status_code == 404
        assert built.get("/api/deals/999").json()["detail"] == "Deal not found."


@pytest.mark.parametrize("path", ["/openapi.json", "/docs", "/redoc"])
def test_the_api_s_description_is_not_served(
    built: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, path: str
) -> None:
    # With a built frontend they're like any other unknown address: the app's own page.
    assert built.get(path).text == PAGE
    monkeypatch.setattr(static, "DIST", tmp_path / "not-built")
    unbuilt = TestClient(create_app(), base_url="http://localhost", client=THIS_COMPUTER)
    assert unbuilt.get(path).status_code == 404


def test_without_a_build_there_are_no_pages(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(static, "DIST", tmp_path / "not-built")
    client = TestClient(create_app(), base_url="http://localhost", client=THIS_COMPUTER)
    assert client.get("/deals").status_code == 404
