from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Integer, String

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Links(Base):
    __tablename__ = "links"

    link_id = Column(Integer, primary_key=True, index=True)
    original_link = Column(String(2048), nullable=False)
    # User-facing alias, retained for compatibility/display. Resolution uses
    # short_code so aliases and generated codes share one canonical namespace.
    alias = Column(String(64), nullable=True, unique=True)
    short_code = Column(String(64), nullable=False, unique=True, index=True)
    password_hash = Column(String(256), nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)
