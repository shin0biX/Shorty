import os
import fcntl
from pathlib import Path

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

from shorty_utils import encode_base62, generate_short_code, is_reserved_code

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
    """Add the canonical short-code column and normalize old rows."""
    lock_path = None
    if DATABASE_URL.startswith("sqlite"):
        from urllib.parse import urlsplit

        db_path = urlsplit(DATABASE_URL).path
        if db_path and db_path not in ("/", "/:memory:", ":memory:"):
            parent = Path(db_path).parent
            if str(parent) in ("", "."):
                parent = Path(".")
            lock_path = parent / "shortner.db.migration.lock"
    lock_file = None
    if lock_path is not None:
        lock_path.parent.mkdir(parents=True, exist_ok=True)
        lock_file = lock_path.open("w")
        fcntl.flock(lock_file, fcntl.LOCK_EX)
    try:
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

        with SessionLocal() as db:
            from models import Links

            rows = db.query(Links).order_by(Links.link_id).all()
            used: set[str] = set()
            for row in rows:
                if row.alias and row.alias not in used:
                    used.add(row.alias)

            for row in rows:
                if row.alias:
                    row.short_code = row.alias
                    used.add(row.short_code)
                    continue
                candidate = row.short_code
                if (
                    not isinstance(candidate, str)
                    or not candidate
                    or candidate in used
                    or is_reserved_code(candidate)
                ):
                    candidate = encode_base62(row.link_id) if row.link_id and row.link_id > 0 else generate_short_code()
                    while candidate in used or is_reserved_code(candidate):
                        candidate = generate_short_code()
                row.short_code = candidate
                used.add(candidate)
            db.commit()

        with engine.begin() as connection:
            connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_links_short_code ON links (short_code)"))
    finally:
        if lock_file is not None:
            fcntl.flock(lock_file, fcntl.LOCK_UN)
            lock_file.close()
