"""The settings, read from the environment each time they're asked for.

Accountable runs in one of two modes (AUTH-6):

- `supabase`, the default: the data is in Postgres on Supabase and people sign in with Supabase
  Auth. It needs DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. `npm run dev` hands
  uvicorn the .env file, and Render sets them itself (Decision 36).
- `local`, set by ACCOUNTABLE_MODE=local: the SQLite file and a built-in test user, for
  `npm run dev:local`, ui-check and the tests. It refuses to run anywhere but this computer
  (Decision 30).
"""

import os
from dataclasses import dataclass
from typing import Literal

Mode = Literal["supabase", "local"]
MODES: tuple[Mode, ...] = ("supabase", "local")

# The three settings Supabase mode needs, in the order they're checked and named.
SUPABASE_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


class SettingsError(RuntimeError):
    """A setting is missing or can't be used, so Accountable can't start."""


class MissingSetting(SettingsError):
    def __init__(self, name: str) -> None:
        super().__init__(
            f"{name} is missing. Add it to .env on this computer, or to the service's environment on Render."
        )
        self.name = name


class UnsafeLocalMode(SettingsError):
    """Local mode lets anyone in as the test user, so it runs only on this computer (Decision 30)."""


@dataclass(frozen=True)
class Settings:
    mode: Mode
    database_url: str | None
    supabase_url: str | None
    publishable_key: str | None
    # The address Render gives the service, such as accountable.onrender.com.
    render_host: str | None

    @property
    def is_local(self) -> bool:
        return self.mode == "local"


def _read(name: str) -> str | None:
    value = os.environ.get(name, "").strip()
    return value or None


def _mode() -> Mode:
    text = (_read("ACCOUNTABLE_MODE") or "supabase").lower()
    for mode in MODES:
        if text == mode:
            return mode
    raise SettingsError(f"ACCOUNTABLE_MODE is {text!r}. Use supabase or local.")


def is_on_render() -> bool:
    return bool(_read("RENDER") or _read("RENDER_EXTERNAL_HOSTNAME"))


def get() -> Settings:
    """The settings, checked: Supabase mode names the first one that's missing, and local mode
    refuses Postgres and Render.
    """
    mode = _mode()
    if mode == "supabase":
        for name in SUPABASE_SETTINGS:
            if _read(name) is None:
                raise MissingSetting(name)
    else:
        if _read("DATABASE_URL") is not None:
            raise UnsafeLocalMode(
                "Local mode runs only on the SQLite file, and DATABASE_URL is set. "
                "Use npm run dev for Supabase, or unset DATABASE_URL."
            )
        if is_on_render():
            raise UnsafeLocalMode("Local mode lets anyone in as the test user, so it doesn't run on Render.")
    supabase_url = _read("SUPABASE_URL")
    return Settings(
        mode=mode,
        database_url=_read("DATABASE_URL") if mode == "supabase" else None,
        supabase_url=supabase_url.rstrip("/") if supabase_url and mode == "supabase" else None,
        publishable_key=_read("SUPABASE_PUBLISHABLE_KEY") if mode == "supabase" else None,
        render_host=_read("RENDER_EXTERNAL_HOSTNAME"),
    )
