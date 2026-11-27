import os
from pathlib import Path

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

Base = declarative_base()

BASE_DIR = Path(__file__).resolve().parent
DATABASE_URL = os.environ.get("SHORTY_DATABASE_URL") or f"sqlite:///{BASE_DIR / 'shortner.db'}"
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False, "timeout": 10} if DATABASE_URL.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(autoflush=False, bind=engine)


if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA busy_timeout=10000")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


def run_migrations() -> None:
    """Add the canonical short-code column to databases created by old Shorty."""
    inspector = inspect(engine)
    if "links" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("links")}
    if "short_code" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE links ADD COLUMN short_code VARCHAR(64)"))
        print("migration: added links.short_code")
    if "created_at" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE links ADD COLUMN created_at DATETIME"))
            connection.execute(text("UPDATE links SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL"))
        print("migration: added links.created_at")

    # Import lazily to avoid a models/database import cycle.
    from models import Links
    from shorty_utils import encode_base62, generate_short_code, is_reserved_code

    with SessionLocal() as db:
        rows = db.query(Links).order_by(Links.link_id).all()
        used = {row.alias for row in rows if row.alias}
        for row in rows:
            if row.short_code:
                used.add(row.short_code)
                continue
            if row.alias:
                row.short_code = row.alias
                used.add(row.short_code)
                continue
            candidate = encode_base62(row.link_id)
            if candidate in used or is_reserved_code(candidate):
                while candidate in used or is_reserved_code(candidate):
                    candidate = generate_short_code()
            row.short_code = candidate
            used.add(candidate)
        db.commit()

    with engine.begin() as connection:
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_links_short_code ON links (short_code)"))
