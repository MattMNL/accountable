"""People, and who added, changed or made each record (WHO-1, Decision 32).

Adds the users table with the "Sample data" user, and `created_by` and `updated_by` on
organizations, contacts, deals and activities, and `created_by` on events. Rows that are
already there were added by "Sample data". On Postgres it also turns on row-level security,
with no policies, on every table, so Supabase's own API can't read or change them with the
publishable key (Decision 34).

Revision ID: 0002
Revises: 0001
"""

import warnings

import sqlalchemy as sa
from alembic import op
from sqlalchemy.exc import SAWarning

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

SAMPLE_USER_ID = "00000000-0000-0000-0000-000000000000"
SAMPLE_USER_NAME = "Sample data"

WHO_COLUMNS = {
    "organizations": ["created_by", "updated_by"],
    "contacts": ["created_by", "updated_by"],
    "deals": ["created_by", "updated_by"],
    "activities": ["created_by", "updated_by"],
    "events": ["created_by"],
}

# The indexes on lower(), which SQLite can't read back when it rebuilds a table, so they'd be
# lost: they're made again after the rebuild (detail 18). Postgres changes the tables in place.
LOWER_INDEXES = {
    "organizations": ("ix_organizations_name_lower", "lower(name)"),
    "contacts": ("ix_contacts_email_lower", "lower(email)"),
}


def add_who_columns(table: str, columns: list[str]) -> None:
    for column in columns:
        op.add_column(table, sa.Column(column, sa.String(36), nullable=True))
    rows = sa.table(table, *(sa.column(column, sa.String(36)) for column in columns))
    op.execute(rows.update().values(dict.fromkeys(columns, SAMPLE_USER_ID)))
    with warnings.catch_warnings():
        # SQLite's rebuild can't read the lower() indexes back, and says so. They're made again
        # in restore_lower_index.
        warnings.filterwarnings("ignore", "Skipped unsupported reflection of expression-based index", SAWarning)
        with op.batch_alter_table(table) as batch:
            for column in columns:
                batch.alter_column(column, existing_type=sa.String(36), nullable=False)
                batch.create_foreign_key(f"{table}_{column}_fkey", "users", [column], ["id"])
                batch.create_index(f"ix_{table}_{column}", [column])


def restore_lower_index(table: str) -> None:
    name, expression = LOWER_INDEXES[table]
    if name not in {index["name"] for index in sa.inspect(op.get_bind()).get_indexes(table)}:
        op.create_index(name, table, [sa.text(expression)], unique=True)


def upgrade() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("email", sa.String(254)),
        sa.Column("name", sa.String(120), nullable=False),
    )
    op.bulk_insert(users, [{"id": SAMPLE_USER_ID, "email": None, "name": SAMPLE_USER_NAME}])
    for table, columns in WHO_COLUMNS.items():
        add_who_columns(table, columns)
    dialect = op.get_bind().dialect.name
    if dialect == "sqlite":
        for table in LOWER_INDEXES:
            restore_lower_index(table)
    if dialect == "postgresql":
        for table in ["users", *WHO_COLUMNS, "alembic_version"]:
            op.execute(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    for table, columns in WHO_COLUMNS.items():
        with op.batch_alter_table(table) as batch:
            for column in columns:
                batch.drop_index(f"ix_{table}_{column}")
                batch.drop_constraint(f"{table}_{column}_fkey", type_="foreignkey")
                batch.drop_column(column)
    if op.get_bind().dialect.name == "sqlite":
        for table in LOWER_INDEXES:
            restore_lower_index(table)
    op.drop_table("users")
