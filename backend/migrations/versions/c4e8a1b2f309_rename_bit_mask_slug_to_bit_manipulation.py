"""rename bit-mask tutorial slug to bit-manipulation

Revision ID: c4e8a1b2f309
Revises: 780175a37a74
Create Date: 2026-12-12 18:22:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'c4e8a1b2f309'
down_revision = '780175a37a74'
branch_labels = None
depends_on = None


def upgrade():
    conn = op.get_bind()
    has_new = conn.execute(
        sa.text("SELECT 1 FROM tutorials WHERE slug = 'bit-manipulation'")
    ).first()
    if not has_new:
        conn.execute(
            sa.text(
                "UPDATE tutorials SET slug = 'bit-manipulation' WHERE slug = 'bit-mask'"
            )
        )


def downgrade():
    conn = op.get_bind()
    has_old = conn.execute(
        sa.text("SELECT 1 FROM tutorials WHERE slug = 'bit-mask'")
    ).first()
    if not has_old:
        conn.execute(
            sa.text(
                "UPDATE tutorials SET slug = 'bit-mask' WHERE slug = 'bit-manipulation'"
            )
        )
