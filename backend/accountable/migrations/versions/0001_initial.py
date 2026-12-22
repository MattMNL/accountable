"""The tables as they were before migrations: organizations, contacts, deals, activities and events.

A SQLite file from before migrations already has exactly these, so it's marked as at this
revision without running it (Decision 33). The lists in the checks are written out, so this
migration stays as it was when later ones change them.

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

INDUSTRIES = [
    "Software & IT",
    "Financial services",
    "Healthcare",
    "Manufacturing",
    "Retail & e-commerce",
    "Education",
    "Professional services",
    "Logistics & transport",
    "Media & marketing",
    "Real estate & construction",
    "Energy & utilities",
    "Hospitality & travel",
    "Non-profit",
    "Public sector",
    "Other",
]
STATUSES = ["lead", "qualified", "customer"]
STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]
ACTIVITY_TYPES = ["note", "call", "email", "meeting"]


def in_list(column: str, values: list[str]) -> str:
    quoted = ", ".join("'" + value.replace("'", "''") + "'" for value in values)
    return f"{column} IN ({quoted})"


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("website", sa.String(300)),
        sa.Column("industry", sa.String(60)),
        sa.Column("notes", sa.Text),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(in_list("industry", INDUSTRIES), name="organizations_industry"),
    )
    op.create_index("ix_organizations_name_lower", "organizations", [sa.text("lower(name)")], unique=True)

    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("first_name", sa.String(60), nullable=False),
        sa.Column("last_name", sa.String(60)),
        sa.Column("email", sa.String(254)),
        sa.Column("phone", sa.String(60)),
        sa.Column("job_title", sa.String(120)),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id"), index=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="lead"),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(in_list("status", STATUSES), name="contacts_status"),
    )
    op.create_index("ix_contacts_email_lower", "contacts", [sa.text("lower(email)")], unique=True)

    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id"), nullable=False, index=True),
        sa.Column("main_contact_id", sa.Integer, sa.ForeignKey("contacts.id"), index=True),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date, nullable=False),
        sa.Column("position", sa.Integer, nullable=False, server_default="0"),
        sa.Column("furthest_stage", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(in_list("stage", STAGES), name="deals_stage"),
        sa.CheckConstraint(in_list("furthest_stage", FUNNEL_STAGES), name="deals_furthest_stage"),
        sa.CheckConstraint("value >= 0 AND value <= 100000000", name="deals_value"),
        sa.CheckConstraint("probability >= 0 AND probability <= 100", name="deals_probability"),
    )
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])

    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id"), index=True),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id"), index=True),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("follow_up_on", sa.Date),
        # false() is 0 on SQLite, as before, and false on Postgres, which has a real boolean.
        sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(in_list("type", ACTIVITY_TYPES), name="activities_type"),
        sa.CheckConstraint(
            "(contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)",
            name="activities_one_record",
        ),
    )
    op.create_index("ix_activities_done_follow_up", "activities", ["done", "follow_up_on"])

    op.create_table(
        "events",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id"), index=True),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id"), index=True),
        sa.Column("from_value", sa.String(20)),
        sa.Column("to_value", sa.String(20), nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(
            "(kind = 'stage_changed' AND deal_id IS NOT NULL AND contact_id IS NULL)"
            " OR (kind = 'status_changed' AND contact_id IS NOT NULL AND deal_id IS NULL)",
            name="events_kind",
        ),
    )
    op.create_index("ix_events_occurred_at", "events", ["occurred_at"])


def downgrade() -> None:
    for table in ["events", "activities", "deals", "contacts", "organizations"]:
        op.drop_table(table)
