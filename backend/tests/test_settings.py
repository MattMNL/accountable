import pytest

from accountable import settings

SUPABASE = {
    "DATABASE_URL": "postgresql://postgres.project:password@pooler.example.invalid:5432/postgres",
    "SUPABASE_URL": "https://project.supabase.example/",
    "SUPABASE_PUBLISHABLE_KEY": "publishable-for-tests",
}


def use(monkeypatch: pytest.MonkeyPatch, **values: str) -> None:
    for name, value in values.items():
        monkeypatch.setenv(name, value)


def test_supabase_mode_is_the_default_and_reads_its_three_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ACCOUNTABLE_MODE")
    use(monkeypatch, **SUPABASE)
    current = settings.get()
    assert current.mode == "supabase"
    assert not current.is_local
    assert current.database_url == SUPABASE["DATABASE_URL"]
    assert current.supabase_url == "https://project.supabase.example"
    assert current.publishable_key == "publishable-for-tests"


@pytest.mark.parametrize("missing", settings.SUPABASE_SETTINGS)
def test_supabase_mode_names_a_missing_setting(monkeypatch: pytest.MonkeyPatch, missing: str) -> None:
    use(monkeypatch, ACCOUNTABLE_MODE="supabase", **SUPABASE)
    monkeypatch.setenv(missing, "  ")
    with pytest.raises(settings.MissingSetting, match=f"^{missing} is missing") as raised:
        settings.get()
    assert raised.value.name == missing


def test_local_mode_needs_no_settings_and_ignores_supabase_s(monkeypatch: pytest.MonkeyPatch) -> None:
    use(monkeypatch, SUPABASE_URL=SUPABASE["SUPABASE_URL"], SUPABASE_PUBLISHABLE_KEY="publishable-for-tests")
    current = settings.get()
    assert current.is_local
    assert (current.database_url, current.supabase_url, current.publishable_key) == (None, None, None)


def test_local_mode_refuses_to_run_on_postgres(monkeypatch: pytest.MonkeyPatch) -> None:
    use(monkeypatch, DATABASE_URL=SUPABASE["DATABASE_URL"])
    with pytest.raises(settings.UnsafeLocalMode, match="only on the SQLite file"):
        settings.get()


@pytest.mark.parametrize("name", ["RENDER", "RENDER_EXTERNAL_HOSTNAME"])
def test_local_mode_refuses_to_run_on_render(monkeypatch: pytest.MonkeyPatch, name: str) -> None:
    monkeypatch.setenv(name, "accountable.onrender.com")
    with pytest.raises(settings.UnsafeLocalMode, match="doesn't run on Render"):
        settings.get()


def test_an_unknown_mode_is_named(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ACCOUNTABLE_MODE", "production")
    with pytest.raises(settings.SettingsError, match="'production'. Use supabase or local."):
        settings.get()


def test_the_render_address_is_read_in_supabase_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    use(monkeypatch, ACCOUNTABLE_MODE="Supabase", RENDER_EXTERNAL_HOSTNAME="accountable.onrender.com", **SUPABASE)
    assert settings.get().render_host == "accountable.onrender.com"
