"""
Database connection.

SQLAlchemy lets the same Python code talk to SQLite (development) or
PostgreSQL (production). Switch by changing DATABASE_URL in .env.
"""
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import get_settings

settings = get_settings()
_is_sqlite = settings.database_url.startswith("sqlite")

engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False} if _is_sqlite else {},
    pool_pre_ping=True,
    # Hosted MySQL/PostgreSQL servers close connections left idle for a few minutes;
    # recycling them first avoids "server has gone away" errors.
    pool_recycle=-1 if _is_sqlite else 280,
)

if _is_sqlite:
    # SQLite does not enforce foreign keys unless asked to.
    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    """FastAPI dependency: opens one DB session per request and always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
