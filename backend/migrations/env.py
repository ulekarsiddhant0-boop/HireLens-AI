from alembic import context
from hirelens import candidate, events, product, quality_routes  # noqa: F401
from hirelens.config import get_settings
from hirelens.db import Base, engine_for

settings = get_settings()

if context.is_offline_mode():
    context.configure(
        url=settings.database_url,
        target_metadata=Base.metadata,
        literal_binds=True,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()
else:
    with engine_for(settings.database_url).connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()
