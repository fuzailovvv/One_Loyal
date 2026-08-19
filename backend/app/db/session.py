from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.settings import get_settings

settings = get_settings()

# NullPool is used intentionally: each request gets a fresh connection.
# In production behind pgbouncer or with high concurrency, switch to
# pool_size/max_overflow settings and remove poolclass=NullPool.
engine = create_async_engine(
    settings.database_url,
    echo=settings.debug,
    pool_pre_ping=True,
    poolclass=NullPool if settings.environment == "local" else None,
    **(
        {"pool_size": 10, "max_overflow": 20}
        if settings.environment != "local"
        else {}
    ),
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    autoflush=False,
    expire_on_commit=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session


async def dispose_db_engine() -> None:
    await engine.dispose()

