from sqlalchemy import create_engine

from alembic import context
from app import models  # noqa: F401  (enregistre les tables)
from app.core.database import Base, engine

# L'URL vient de DATABASE_URL (voir app/core/config.py)
url = engine.url.render_as_string(hide_password=False)

with create_engine(url).connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
