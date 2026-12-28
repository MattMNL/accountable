"""Runs the migrations on the connection `migrations.upgrade()` hands over (Decision 33).

Offline, it writes their SQL for a database without connecting to one, which is how the tests
check the Postgres migrations without Postgres.
"""

from alembic import context

# Importing an area's tables is what adds them to the metadata, so every area with tables is here.
import accountable.company.tables
import accountable.crm.tables
import accountable.db
import accountable.products.tables

metadata = accountable.db.metadata

if context.is_offline_mode():
    context.configure(
        dialect_name=context.config.attributes.get("dialect", "postgresql"),
        target_metadata=metadata,
        literal_binds=True,
        transactional_ddl=True,
    )
else:
    connection = context.config.attributes.get("connection")
    if connection is None:
        raise RuntimeError(
            "Run the migrations through accountable.migrations.upgrade(), which gives them a connection."
        )
    context.configure(
        connection=connection,
        target_metadata=metadata,
        # SQLite changes a table by rebuilding it, so its migrations say so with batch_alter_table.
        render_as_batch=True,
        # Both databases roll back DDL with the rest of a transaction, so either every migration
        # is applied or none is, and a failed upgrade leaves the data as it was.
        transactional_ddl=True,
    )

with context.begin_transaction():
    context.run_migrations()
