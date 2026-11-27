import os
import tempfile
from pathlib import Path

import fakeredis
import pytest
from fastapi.testclient import TestClient

_TEST_DIR = tempfile.TemporaryDirectory(prefix="shorty-tests-")
os.environ["SHORTY_DATABASE_URL"] = f"sqlite:///{Path(_TEST_DIR.name) / 'tests.db'}"
os.environ["SHORTY_PUBLIC_URL"] = "http://testserver"

from main import app
from database import SessionLocal
from models import Links
from routes import routes


@pytest.fixture
def client(monkeypatch):
    fake = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr(routes, "r", fake)
    with SessionLocal() as db:
        db.query(Links).delete()
        db.commit()
    routes._memory_rate.clear()
    with TestClient(app) as test_client:
        yield test_client


def create_link(client, **payload):
    response = client.post("/shorten-link", json={"original_link": "https://example.com", **payload})
    assert response.status_code == 200, response.text
    return response.json()["short_code"]


def test_protected_analytics_redacts_destination_and_preserves_password(client):
    code = create_link(client, alias="secret", password=" pass ")
    analytics = client.get(f"/analytics/{code}")
    assert analytics.status_code == 403

    assert client.post(f"/unlock/{code}", json={"password": "pass"}).status_code == 401
    unlocked = client.post(f"/unlock/{code}", json={"password": " pass "})
    assert unlocked.status_code == 200
    assert unlocked.json()["original_url"] == "https://example.com"


def test_alias_validation_and_reserved_names(client):
    for alias in ("a/b", "ab", "docs", "assets", "bad?x", "x" * 65):
        response = client.post(
            "/shorten-link",
            json={"original_link": "https://example.com", "alias": alias},
        )
        assert response.status_code == 422, (alias, response.text)


def test_generated_code_cannot_be_stolen_as_alias(client):
    code = create_link(client)
    collision = client.post(
        "/shorten-link",
        json={"original_link": "https://attacker.example", "alias": code},
    )
    assert collision.status_code == 409
    redirect = client.get(f"/{code}", follow_redirects=False)
    assert redirect.status_code == 302
    assert redirect.headers["location"] == "https://example.com"


def test_redirect_rate_limit_is_enforced(client):
    code = create_link(client)
    statuses = [client.get(f"/{code}", follow_redirects=False).status_code for _ in range(61)]
    assert statuses[:60] == [302] * 60
    assert statuses[60] == 429


def test_unlock_rate_limit_is_enforced(client):
    code = create_link(client, alias="protected", password="correct")
    statuses = [
        client.post(f"/unlock/{code}", json={"password": "wrong"}).status_code
        for _ in range(6)
    ]
    assert statuses[:5] == [401] * 5
    assert statuses[5] == 429


def test_cached_redirects_keep_analytics_consistent(client):
    code = create_link(client)
    for _ in range(2):
        assert client.get(f"/{code}", follow_redirects=False).status_code == 302
    analytics = client.get(f"/analytics/{code}").json()
    assert analytics["clicks"] == 2
    assert analytics["tracked"] == 2
    assert analytics["devices"] == {"PC": 2}


def test_invalid_codes_are_controlled_404s(client):
    for code in ("!!!", "K9VIxAiFIwI", "A" * 64):
        response = client.get(f"/analytics/{code}")
        assert response.status_code == 404, response.text


def test_untrusted_cors_origin_is_not_mirrored(client):
    response = client.options(
        "/shorten-link",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert response.headers.get("access-control-allow-origin") != "https://evil.example"


def test_analytics_outage_is_not_reported_as_zero(client, monkeypatch):
    code = create_link(client)

    class BrokenRedis:
        def get(self, *args, **kwargs):
            raise ConnectionError("down")

        def pipeline(self, *args, **kwargs):
            raise ConnectionError("down")

    monkeypatch.setattr(routes, "r", BrokenRedis())
    response = client.get(f"/analytics/{code}")
    assert response.status_code == 503


def test_legacy_password_hash_is_upgraded_after_unlock(client):
    import hashlib
    code = create_link(client, alias="legacy", password="old-password")
    with SessionLocal() as db:
        link = db.query(Links).filter(Links.short_code == code).one()
        link.password_hash = hashlib.sha256(b"old-password").hexdigest()
        db.commit()
    assert client.post(f"/unlock/{code}", json={"password": "old-password"}).status_code == 200
    with SessionLocal() as db:
        link = db.query(Links).filter(Links.short_code == code).one()
        assert link.password_hash.startswith("scrypt$")


def test_only_http_destinations_are_accepted(client):
    for destination in ("javascript:alert(1)", "ftp://example.com", "data:text/plain,hello"):
        response = client.post("/shorten-link", json={"original_link": destination})
        assert response.status_code == 422, response.text


def test_invalid_ports_and_backslashes_are_rejected(client):
    for destination in (
        "https://example.com:bad",
        "https://example.com:99999",
        "https://example.com:0",
        "https://example.com\\@evil.example",
    ):
        response = client.post("/shorten-link", json={"original_link": destination})
        assert response.status_code == 422, (destination, response.text)


def test_oversized_request_body_is_rejected(client):
    response = client.post(
        "/shorten-link",
        content=b'{"original_link":"https://example.com","padding":"' + b'x' * 20000 + b'"}',
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413


def test_duplicate_content_length_is_rejected(client):
    response = client.post(
        "/shorten-link",
        content=b'{"original_link":"https://example.com"}',
        headers=[
            ("Content-Type", "application/json"),
            ("Content-Length", "30"),
            ("Content-Length", "100000"),
        ],
    )
    assert response.status_code == 413


def test_concurrent_alias_creation_has_one_winner(client):
    import concurrent.futures

    def create(index):
        return client.post(
            "/shorten-link",
            json={"original_link": f"https://example.com/{index}", "alias": "racealias"},
        ).status_code

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
        statuses = list(executor.map(create, range(6)))
    assert statuses.count(200) == 1, statuses
    assert statuses.count(409) == 5, statuses


def test_redis_keys_are_namespaced(client):
    code = create_link(client)
    client.get(f"/{code}", follow_redirects=False)
    keys = routes.r.keys("*")
    assert keys and all(key.startswith("shorty:") for key in keys), keys


def test_old_base62_spelling_does_not_resolve_aliased_link(client):
    create_link(client, alias="canonical")
    # ID 1 used to encode as B. Canonical lookup must not retain that alias.
    assert client.get("/B", follow_redirects=False).status_code == 404


def test_forwarded_ip_is_ignored_without_trusted_proxy(monkeypatch):
    from starlette.requests import Request
    monkeypatch.setattr(routes, "TRUSTED_PROXIES", set())
    request = Request({
        "type": "http",
        "headers": [(b"x-forwarded-for", b"203.0.113.9")],
        "client": ("198.51.100.7", 1234),
    })
    assert routes.client_ip(request) == "198.51.100.7"


def test_trusted_proxy_chain_uses_first_untrusted_address(monkeypatch):
    from starlette.requests import Request
    monkeypatch.setattr(routes, "TRUSTED_PROXIES", {"10.0.0.2", "10.0.0.3"})
    request = Request({
        "type": "http",
        "headers": [(b"x-forwarded-for", b"203.0.113.9, 10.0.0.3")],
        "client": ("10.0.0.2", 1234),
    })
    assert routes.client_ip(request) == "203.0.113.9"


def test_private_ip_is_never_sent_to_geo_provider(client, monkeypatch):
    calls = []
    monkeypatch.setattr(routes.requests, "get", lambda *args, **kwargs: calls.append((args, kwargs)))
    routes.record_analytics(1, "10.0.0.1", "test-agent")
    assert calls == []


def test_allowed_cors_origin_is_explicit(client):
    response = client.options(
        "/shorten-link",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_docs_are_disabled_by_default(client):
    assert client.get("/docs").status_code == 404


def test_security_headers_and_frontend_cache_policy(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]
    assert response.headers["cache-control"] == "no-cache"

