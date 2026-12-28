import io
import warnings
from datetime import date, datetime
from typing import Any

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy.exc import IntegrityError, OperationalError, SAWarning

from accountable import db, migrations, users
from accountable.company import sample
from accountable.company.tables import company_settings
from accountable.crm import tables
from accountable.products.tables import products
from tests.conftest import Clock

SAMPLE = users.SAMPLE_USER_ID
EXPRESSION_INDEXES = {"ix_organizations_name_lower", "ix_contacts_email_lower", "ix_products_name_lower"}


def sqlite_objects() -> dict[str, str]:
    master = sa.table("sqlite_master", sa.column("name", sa.String), sa.column("sql", sa.String))
    with db.read() as conn:
        return {row.name: row.sql for row in conn.execute(sa.select(master.c.name, master.c.sql))}


@pytest.mark.filterwarnings("ignore:.*expression-based index")
def test_on_an_empty_database_the_migrations_build_the_tables_the_code_has() -> None:
    # Each test's database is a copy of one the migrations built on an empty file.
    with db.get_engine().connect() as conn:
        assert migrations.current_revision(conn) == migrations.head() == "0004"
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
    # SQLite can't read back indexes on lower(), so alembic can't compare them: they're
    # checked by name here.
    objects = sqlite_objects()
    assert "lower(name)" in objects["ix_organizations_name_lower"]
    assert "lower(email)" in objects["ix_contacts_email_lower"]
    assert "UNIQUE INDEX" in objects["ix_products_name_lower"] and "lower(name)" in objects["ix_products_name_lower"]


def make_old_database() -> None:
    """A SQLite file as the app made it before there were migrations: 0001's tables, with rows."""
    with db.get_engine().connect() as conn:
        command.upgrade(migrations.config(conn), "0001")
        conn.commit()
    moment = datetime(2026, 11, 2, 9, 30)
    metadata = sa.MetaData()
    # SQLite can't read back the indexes on lower(), and these rows don't need them.
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore", "Skipped unsupported reflection of expression-based index", SAWarning)
        old = {
            name: sa.Table(name, metadata, autoload_with=db.get_engine())
            for name in sa.inspect(db.get_engine()).get_table_names()
        }
    with db.transaction() as conn:
        conn.execute(old["alembic_version"].delete())
        conn.execute(old["organizations"].insert().values(id=1, name="Northwind", created_at=moment, updated_at=moment))
        conn.execute(
            old["contacts"]
            .insert()
            .values(
                id=1,
                first_name="Dana",
                email="Dana@Northwind.example",
                organization_id=1,
                created_at=moment,
                updated_at=moment,
            )
        )
        deal = {"name": "Renewal", "organization_id": 1, "main_contact_id": 1, "stage": "qualified", "value": 9000}
        conn.execute(
            old["deals"]
            .insert()
            .values(
                id=1,
                **deal,
                probability=25,
                close_date=date(2026, 12, 1),
                furthest_stage="qualified",
                created_at=moment,
                updated_at=moment,
            )
        )
        conn.execute(
            old["activities"]
            .insert()
            .values(
                id=1,
                type="call",
                deal_id=1,
                description="Called Dana",
                occurred_at=moment,
                created_at=moment,
                updated_at=moment,
            )
        )
        conn.execute(
            old["events"]
            .insert()
            .values(id=1, kind="stage_changed", deal_id=1, from_value="new", to_value="qualified", occurred_at=moment)
        )


def test_an_old_database_is_upgraded_and_keeps_its_rows_with_sample_data_as_their_author() -> None:
    db.reset_engine()
    db.db_path().unlink()
    make_old_database()
    assert migrations.upgrade() is False
    with db.read() as conn:
        assert migrations.current_revision(conn) == "0004"
        for table in [tables.organizations, tables.contacts, tables.deals, tables.activities]:
            row = conn.execute(sa.select(table)).one()
            assert (row.created_by, row.updated_by) == (SAMPLE, SAMPLE), table.name
        event = conn.execute(sa.select(tables.events)).one()
        assert (event.to_value, event.created_by) == ("qualified", SAMPLE)
        contact = conn.execute(sa.select(tables.contacts)).one()
        assert (contact.first_name, contact.email, contact.organization_id) == ("Dana", "Dana@Northwind.example", 1)
        # It isn't a new database, so it starts with no products (DATA-2).
        assert conn.execute(sa.select(products)).all() == []
        assert conn.exec_driver_sql("PRAGMA foreign_key_check").all() == []
    assert EXPRESSION_INDEXES <= set(sqlite_objects())


def test_a_database_from_before_there_were_products_gets_an_empty_table_and_keeps_its_rows() -> None:
    db.reset_engine()
    db.db_path().unlink()
    make_old_database()
    with db.get_engine().connect() as conn:
        # SQLite rebuilds its tables in 0002, which needs the foreign keys off, as in upgrade().
        raw: Any = conn.connection.driver_connection
        raw.execute("PRAGMA foreign_keys=OFF")
        with conn.begin():
            command.stamp(migrations.config(conn), "0001")
            command.upgrade(migrations.config(conn), "0002")
    db.reset_engine()
    records = [tables.organizations, tables.contacts, tables.deals, tables.activities, tables.events, db.users]

    def rows() -> dict[str, list[tuple[object, ...]]]:
        with db.read() as conn:
            return {table.name: [tuple(row) for row in conn.execute(sa.select(table))] for table in records}

    before = rows()
    assert all(before.values())
    assert not sa.inspect(db.get_engine()).has_table("products")
    assert migrations.upgrade() is False
    assert rows() == before
    with db.read() as conn:
        assert conn.execute(sa.select(products)).all() == []


@pytest.mark.parametrize(
    ("table", "values"),
    [
        ("organizations", {"name": "NORTHWIND"}),
        ("contacts", {"first_name": "Dee", "email": "dana@northwind.EXAMPLE"}),
        ("products", {"name": "TRAINING day", "unit_price_cents": 100}),
    ],
)
def test_an_upgraded_database_still_refuses_duplicates(table: str, values: dict[str, Any]) -> None:
    db.reset_engine()
    db.db_path().unlink()
    make_old_database()
    migrations.upgrade()
    moment = datetime(2026, 12, 1)
    who = {"created_at": moment, "updated_at": moment, "created_by": SAMPLE, "updated_by": SAMPLE}
    with db.transaction() as conn:
        conn.execute(products.insert().values(name="Training day", unit_price_cents=100, **who))
    with pytest.raises(IntegrityError, match="UNIQUE"), db.transaction() as conn:
        conn.execute(db.metadata.tables[table].insert().values(**values, **who))


def test_an_upgrade_that_fails_part_way_leaves_the_database_as_it_was() -> None:
    db.reset_engine()
    db.db_path().unlink()
    make_old_database()
    # An index with the name migration 0002 gives the third of its new indexes, so it fails
    # after changing two tables.
    with db.transaction() as conn:
        conn.execute(sa.text("CREATE INDEX ix_deals_created_by ON organizations (website)"))
    with pytest.raises(OperationalError, match="ix_deals_created_by already exists"):
        migrations.upgrade()
    inspector = sa.inspect(db.get_engine())
    assert "users" not in inspector.get_table_names()
    assert "created_by" not in {column["name"] for column in inspector.get_columns("organizations")}
    with db.get_engine().connect() as conn:
        assert migrations.current_revision(conn) is None
    with db.read() as conn:
        assert conn.execute(sa.select(sa.func.count()).select_from(sa.table("organizations"))).scalar() == 1


def settings_row() -> dict[str, object]:
    with db.read() as conn:
        return dict(conn.execute(sa.select(company_settings)).one()._mapping)


def test_a_database_with_a_persons_own_rows_keeps_them_and_gets_the_settings(fixed_clock: Clock) -> None:
    db.reset_engine()
    db.db_path().unlink()
    with db.get_engine().connect() as conn:
        command.upgrade(migrations.config(conn), "0003")
        conn.commit()
    dana = "11111111-2222-4333-8444-555555555555"
    moment = datetime(2026, 12, 1, 9, 30)
    who = {"created_at": moment, "updated_at": moment, "created_by": dana, "updated_by": dana}
    with db.transaction() as conn:
        conn.execute(db.users.insert().values(id=dana, email="dana@northwind.example", name="Dana Ortiz"))
        conn.execute(tables.organizations.insert().values(id=1, name="Northwind", **who))
        conn.execute(products.insert().values(id=1, name="Training day", unit_price_cents=145_000, **who))

    # Not a new database, so the app doesn't load the sample data into it.
    assert migrations.upgrade() is False
    with db.read() as conn:
        organization = conn.execute(sa.select(tables.organizations)).one()
        product = conn.execute(sa.select(products)).one()
        people = set(conn.execute(sa.select(db.users.c.name)).scalars())
        assert conn.exec_driver_sql("PRAGMA foreign_key_check").all() == []
    assert (organization.name, organization.created_by, organization.updated_at) == ("Northwind", dana, moment)
    assert (product.name, product.unit_price_cents, product.updated_by) == ("Training day", 145_000, dana)
    assert people == {"Dana Ortiz", "Sample data"}
    settings = settings_row()
    assert (settings["name"], settings["updated_by"]) == ("Quillmere Software", SAMPLE)
    assert settings["updated_at"] == fixed_clock.now


def test_the_migrations_settings_are_the_sample_datas() -> None:
    """They're written out in both, so that the migration stays as it was."""
    row = settings_row()
    assert (row.pop("id"), row.pop("updated_by")) == (1, SAMPLE)
    del row["updated_at"]
    assert row == sample.QUILLMERE


def postgres_sql() -> str:
    output = io.StringIO()
    alembic_config = migrations.config()
    alembic_config.output_buffer = output
    alembic_config.attributes["dialect"] = "postgresql"
    command.upgrade(alembic_config, "head", sql=True)
    return output.getvalue()


def test_every_migration_compiles_for_postgres_with_row_level_security_on_every_table(fixed_clock: Clock) -> None:
    sql = postgres_sql()
    names = [table.name for table in db.metadata.sorted_tables]
    assert "products" in names
    for table in names:
        assert f"CREATE TABLE {table} (" in sql, table
    for table in [*names, "alembic_version"]:
        assert f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY;' in sql, table
    # Postgres has a real boolean, and changes the tables in place.
    assert "done BOOLEAN DEFAULT false NOT NULL" in sql
    assert "is_active BOOLEAN DEFAULT true NOT NULL" in sql
    assert "CREATE UNIQUE INDEX ix_products_name_lower ON products (lower(name));" in sql
    assert "ALTER TABLE organizations ALTER COLUMN created_by SET NOT NULL;" in sql
    assert "_alembic_tmp" not in sql
    # The settings' row, with the address's line break and the time in it.
    assert "INSERT INTO company_settings" in sql
    assert "'120 Alder Row, Suite 300\nNew York, NY 10001'" in sql
    assert f"'{fixed_clock.now}'" in sql
    assert sql.rstrip().endswith("COMMIT;")
