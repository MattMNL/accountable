import pytest
from sqlalchemy import select

from accountable import db, users


@pytest.mark.parametrize(
    ("metadata", "name"),
    [
        ({"display_name": "Dana Ortiz", "full_name": "Dana M. Ortiz"}, "Dana Ortiz"),
        ({"full_name": "Dana M. Ortiz", "name": "dana"}, "Dana M. Ortiz"),
        ({"name": "  Dana  "}, "Dana"),
        ({"display_name": "   "}, "dana.ortiz"),
        ({}, "dana.ortiz"),
        (None, "dana.ortiz"),
        ({"display_name": 42}, "dana.ortiz"),
    ],
)
def test_a_name_is_the_display_name_or_else_the_email_before_the_at(metadata: dict | None, name: str) -> None:
    assert users.name_for("dana.ortiz@northwind.example", metadata) == name


def test_someone_without_a_name_or_an_email_is_still_named() -> None:
    assert users.name_for(None, None) == "Someone"


def test_a_person_comes_from_their_token_s_claims() -> None:
    person = users.from_claims({"sub": "abc", "email": "lee@example.com", "user_metadata": {"display_name": "Lee"}})
    assert person == users.User(id="abc", email="lee@example.com", name="Lee")
    assert users.from_claims({"sub": "abc", "email": "", "user_metadata": "odd"}) == users.User("abc", None, "Someone")


def test_a_person_is_saved_once_and_kept_up_to_date() -> None:
    users.remember(users.User("abc", "lee@example.com", "Lee"))
    users.remember(users.User("abc", "lee@example.com", "Lee"))
    users.remember(users.User("abc", "lee.park@example.com", "Lee Park"))
    with db.read() as conn:
        rows = list(conn.execute(select(db.users).where(db.users.c.id == "abc")))
    assert [(r.email, r.name) for r in rows] == [("lee.park@example.com", "Lee Park")]


def test_the_sample_data_user_is_there_from_the_start() -> None:
    with db.read() as conn:
        row = conn.execute(select(db.users).where(db.users.c.id == users.SAMPLE_USER_ID)).one()
    assert (row.email, row.name) == (None, "Sample data")
