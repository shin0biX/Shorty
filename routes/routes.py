from __future__ import annotations

import ipaddress
import json
import os
import threading
import time
from collections import defaultdict, deque
from typing import Annotated, Optional

import redis
import requests
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.responses import RedirectResponse
from user_agents import parse
from redis.backoff import NoBackoff
from redis.retry import Retry

from database import SessionLocal
from models import Links
from shorty_utils import (
    generate_short_code,
    hash_password,
    is_reserved_code,
    is_valid_short_code,
    normalize_alias,
    verify_password,
)

router = APIRouter()

REDIS_PREFIX = os.environ.get("SHORTY_REDIS_PREFIX", "shorty").strip().strip(":") or "shorty"
_redis_options = dict(
    decode_responses=True,
    socket_connect_timeout=0.2,
    socket_timeout=0.5,
    retry=Retry(NoBackoff(), 0),
)
if os.environ.get("SHORTY_REDIS_URL"):
    r = redis.Redis.from_url(os.environ["SHORTY_REDIS_URL"], **_redis_options)
else:
    r = redis.Redis(
        host=os.environ.get("SHORTY_REDIS_HOST", "localhost"),
        port=int(os.environ.get("SHORTY_REDIS_PORT", "6379")),
        db=int(os.environ.get("SHORTY_REDIS_DB", "0")),
        password=os.environ.get("SHORTY_REDIS_PASSWORD") or None,
        ssl=os.environ.get("SHORTY_REDIS_SSL", "").lower() in {"1", "true", "yes"},
        **_redis_options,
    )


def redis_key(*parts: str) -> str:
    return ":".join([REDIS_PREFIX, *parts])

PUBLIC_BASE_URL = os.environ.get("SHORTY_PUBLIC_URL", "").rstrip("/")
URL_CACHE_TTL = int(os.environ.get("SHORTY_URL_CACHE_TTL", "3600"))
ANALYTICS_TTL = int(os.environ.get("SHORTY_ANALYTICS_TTL", str(30 * 24 * 3600)))
MAX_LINKS = int(os.environ.get("SHORTY_MAX_LINKS", "100000"))
TRUSTED_PROXIES = {
    value.strip() for value in os.environ.get("SHORTY_TRUSTED_PROXIES", "").split(",") if value.strip()
}

_RATE_SCRIPT = """
local current = redis.call('INCR', KEYS[1])
if current == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return current
"""
GEO_CACHE_LOCK = threading.Lock()
_memory_rate: dict[str, deque] = defaultdict(deque)
_memory_rate_lock = threading.Lock()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


db_dependency = Annotated[Session, Depends(get_db)]


def client_ip(request: Request) -> str:
    """Return a validated client address, honoring XFF only behind trusted proxies."""
    peer = request.client.host if request.client else "unknown"
    if peer not in TRUSTED_PROXIES:
        return peer
    forwarded = request.headers.get("x-forwarded-for", "")
    for candidate in reversed([part.strip() for part in forwarded.split(",") if part.strip()]):
        try:
            address = ipaddress.ip_address(candidate)
        except ValueError:
            continue
        if str(address) in TRUSTED_PROXIES:
            continue
        return str(address)
    return peer


def check_rate_limit(request: Request, action: str, subject: str, limit: int, window: int = 60) -> None:
    key = redis_key("rate", action, subject, client_ip(request))
    allowed = True
    try:
        count = r.eval(_RATE_SCRIPT, 1, key, window)
        allowed = int(count) <= limit
    except Exception:
        # Bounded process-local fallback keeps basic abuse protection when
        # Redis is unavailable instead of silently disabling the limiter.
        now = time.monotonic()
        with _memory_rate_lock:
            bucket = _memory_rate[key]
            while bucket and bucket[0] <= now - window:
                bucket.popleft()
            if len(_memory_rate) > 10000:
                for old_key, old_bucket in list(_memory_rate.items()):
                    if not old_bucket or old_bucket[-1] <= now - window:
                        _memory_rate.pop(old_key, None)
                while len(_memory_rate) > 10000:
                    for old_key in _memory_rate:
                        if old_key != key:
                            _memory_rate.pop(old_key, None)
                            break
            allowed = len(bucket) < limit
            if allowed:
                bucket.append(now)
    if not allowed:
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")


def public_url(short_code: str, request: Request | None = None) -> str:
    base = PUBLIC_BASE_URL or (str(request.base_url).rstrip("/") if request else "")
    return f"{base}/{short_code}"


def find_link(db: Session, short_code: str) -> Optional[Links]:
    if not is_valid_short_code(short_code):
        return None
    return db.query(Links).filter(Links.short_code == short_code).first()


def cache_code_mapping(link: Links) -> None:
    try:
        r.set(redis_key("code", link.short_code), link.link_id, ex=URL_CACHE_TTL)
    except Exception:
        pass


def resolve_link(db: Session, short_code: str) -> Optional[Links]:
    if not is_valid_short_code(short_code):
        return None
    try:
        cached_id = r.get(redis_key("code", short_code))
    except Exception:
        cached_id = None
    if cached_id:
        try:
            link = db.get(Links, int(cached_id))
            if link and link.short_code == short_code:
                return link
        except (TypeError, ValueError):
            pass
    link = find_link(db, short_code)
    if link:
        cache_code_mapping(link)
    return link


def increment_click(link_id: int) -> None:
    try:
        pipe = r.pipeline(transaction=True)
        pipe.incr(redis_key("clicks", str(link_id)))
        pipe.expire(redis_key("clicks", str(link_id)), ANALYTICS_TTL)
        pipe.execute()
    except Exception:
        pass


def record_analytics(link_id: int, ip: str, user_agent_string: str) -> None:
    try:
        ua = parse(user_agent_string or "")
        os_family = ua.os.family or "Unknown"
        browser_family = ua.browser.family or "Unknown"
        device_family = "Mobile" if ua.is_mobile else "Tablet" if ua.is_tablet else "PC"

        country = "Local"
        try:
            address = ipaddress.ip_address(ip)
            if not (
                address.is_private
                or address.is_loopback
                or address.is_link_local
                or address.is_reserved
                or address.is_multicast
            ):
                geo_key = redis_key("geo", str(address))
                with GEO_CACHE_LOCK:
                    country = r.get(geo_key) or ""
                if not country:
                    try:
                        with requests.get(
                            f"https://ip-api.com/json/{address}?fields=status,country",
                            timeout=(1, 2),
                            stream=True,
                            allow_redirects=False,
                        ) as response:
                            if response.status_code == 200:
                                content = response.raw.read(65537, decode_content=True)
                                if len(content) <= 65536:
                                    data = json.loads(content.decode("utf-8")) if content else {}
                                    value = data.get("country")
                                    if data.get("status") == "success" and isinstance(value, str):
                                        country = value[:100]
                    except Exception:
                        country = ""
                if country:
                    with GEO_CACHE_LOCK:
                        if not r.get(geo_key):
                            try:
                                r.setex(geo_key, min(ANALYTICS_TTL, 86400), country)
                            except Exception:
                                pass
        except Exception:
            pass

        keys = [
            redis_key("os", str(link_id)),
            redis_key("browser", str(link_id)),
            redis_key("device", str(link_id)),
            redis_key("country", str(link_id)),
        ]
        values = [os_family[:100], browser_family[:100], device_family, country or "Unknown"]
        pipe = r.pipeline(transaction=True)
        for key, value in zip(keys, values):
            pipe.hincrby(key, value, 1)
            pipe.expire(key, ANALYTICS_TTL)
        pipe.execute()
    except Exception as exc:
        print(f"Analytics background task error: {exc}")


class CreateLinkRequest(BaseModel):
    original_link: str = Field(min_length=1, max_length=2048)
    alias: Optional[str] = Field(default=None, max_length=64)
    password: Optional[str] = Field(default=None, max_length=128)


@router.post("/shorten-link")
def shorten_link(request: CreateLinkRequest, db: db_dependency, http_request: Request):
    check_rate_limit(http_request, "create", "global", 30)
    if db.query(Links).count() >= MAX_LINKS:
        raise HTTPException(status_code=429, detail="Shorty storage limit reached")

    original_link = request.original_link.strip()
    try:
        from urllib.parse import urlsplit
        if any(ord(char) < 32 or char.isspace() for char in original_link):
            raise ValueError
        parsed = urlsplit(original_link)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError
        # Accessing .port validates numeric/range syntax; reject ambiguous
        # backslashes and port 0 rather than storing links browsers cannot use.
        if parsed.port is not None and parsed.port <= 0:
            raise ValueError
        if "\\" in original_link:
            raise ValueError
    except ValueError:
        raise HTTPException(status_code=422, detail="Destination must be a valid HTTP(S) URL")

    try:
        alias = normalize_alias(request.alias)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    password = request.password
    protected = password is not None and password != ""

    if alias:
        existing_alias = db.query(Links).filter(
            (Links.alias == alias) | (Links.short_code == alias)
        ).first()
        if existing_alias:
            raise HTTPException(status_code=409, detail="Alias already taken")
        short_code = alias
    else:
        short_code = generate_short_code()
        while db.query(Links).filter(Links.short_code == short_code).first() or is_reserved_code(short_code):
            short_code = generate_short_code()

    new_link = Links(
        original_link=original_link,
        alias=alias,
        short_code=short_code,
        password_hash=hash_password(password) if protected else None,
    )
    db.add(new_link)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Alias or short code already taken")
    db.refresh(new_link)
    cache_code_mapping(new_link)
    return {
        "short_url": public_url(new_link.short_code, http_request),
        "short_code": new_link.short_code,
    }


@router.get("/{short_code}")
def redirect_to_original(
    short_code: str,
    db: db_dependency,
    request: Request,
    background_tasks: BackgroundTasks,
):
    check_rate_limit(request, "redirect", "global", 60)
    if not is_valid_short_code(short_code):
        raise HTTPException(status_code=404, detail="URL not found")
    link = resolve_link(db, short_code)
    if not link:
        raise HTTPException(status_code=404, detail="URL not found")

    if link.password_hash:
        return RedirectResponse(public_url(f"unlock/{link.short_code}", request), status_code=302)

    increment_click(link.link_id)
    background_tasks.add_task(record_analytics, link.link_id, client_ip(request), request.headers.get("user-agent", ""))
    return RedirectResponse(link.original_link, status_code=302)


class UnlockRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


@router.post("/unlock/{short_code}")
def unlock_link(
    short_code: str,
    req: UnlockRequest,
    db: db_dependency,
    request: Request,
    background_tasks: BackgroundTasks,
):
    check_rate_limit(request, "unlock", short_code, 5)
    if not is_valid_short_code(short_code):
        raise HTTPException(status_code=404, detail="Link not found or not protected")
    link = resolve_link(db, short_code)
    if not link or not link.password_hash:
        raise HTTPException(status_code=404, detail="Link not found or not protected")
    if not verify_password(req.password, link.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect password")
    if not link.password_hash.startswith("scrypt$"):
        link.password_hash = hash_password(req.password)
        db.commit()

    increment_click(link.link_id)
    background_tasks.add_task(record_analytics, link.link_id, client_ip(request), request.headers.get("user-agent", ""))
    return {"original_url": link.original_link}


@router.get("/analytics/{short_code}")
def get_analytics(short_code: str, db: db_dependency, request: Request):
    check_rate_limit(request, "analytics", "global", 30)
    if not is_valid_short_code(short_code):
        raise HTTPException(status_code=404, detail="URL not found")
    link = resolve_link(db, short_code)
    if not link:
        raise HTTPException(status_code=404, detail="URL not found")

    try:
        raw_clicks = r.get(redis_key("clicks", str(link.link_id)))
        pipe = r.pipeline(transaction=False)
        pipe.hgetall(redis_key("os", str(link.link_id)))
        pipe.hgetall(redis_key("browser", str(link.link_id)))
        pipe.hgetall(redis_key("device", str(link.link_id)))
        pipe.hgetall(redis_key("country", str(link.link_id)))
        os_raw, browser_raw, device_raw, country_raw = pipe.execute()
        clicks = int(raw_clicks) if raw_clicks else 0
        devices = {key: int(value) for key, value in device_raw.items()}
        os_data = {key: int(value) for key, value in os_raw.items()}
        browser_data = {key: int(value) for key, value in browser_raw.items()}
        country_data = {key: int(value) for key, value in country_raw.items()}
    except Exception:
        raise HTTPException(status_code=503, detail="Analytics temporarily unavailable")

    tracked = sum(devices.values())
    if link.password_hash:
        raise HTTPException(status_code=403, detail="Analytics are not available for password-protected links")
    return {
        "short_code": link.short_code,
        "original_url": link.original_link,
        "clicks": clicks,
        "tracked": tracked,
        "os": os_data,
        "browsers": browser_data,
        "devices": devices,
        "countries": country_data,
    }
