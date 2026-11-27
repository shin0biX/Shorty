from __future__ import annotations

import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import Response

import models
from database import engine, run_migrations
from routes import routes

ROOT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT_DIR / "frontend" / "dist"
ASSETS_DIR = FRONTEND_DIR / "assets"

# Fresh databases get the current schema; existing databases receive the
# additive canonical-code migration afterwards.
models.Base.metadata.create_all(bind=engine)
run_migrations()

app = FastAPI(title="Shorty URL Shortener")

allowed_origins = {
    origin.strip().rstrip("/")
    for origin in os.environ.get(
        "SHORTY_ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,https://shorty.ujjawalcodes.site",
    ).split(",")
    if origin.strip()
}
if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=sorted(allowed_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

allowed_hosts = os.environ.get("SHORTY_ALLOWED_HOSTS", "").strip()
if allowed_hosts:
    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=[host.strip() for host in allowed_hosts.split(",") if host.strip()],
    )


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self'; style-src 'self'; img-src 'self' data:; "
        "connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    )
    if request.url.scheme == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")


@app.get("/")
async def serve_frontend():
    index = FRONTEND_DIR / "index.html"
    if not index.exists():
        return JSONResponse(
            {"detail": "Frontend not built. Run npm ci && npm run build in frontend/."},
            status_code=503,
        )
    return FileResponse(index)


@app.get("/favicon.svg")
async def serve_favicon():
    favicon = FRONTEND_DIR / "favicon.svg"
    if not favicon.exists():
        raise HTTPException(status_code=404)
    return FileResponse(favicon)


@app.get("/unlock/{short_code}")
async def serve_unlock_page(short_code: str):
    index = FRONTEND_DIR / "index.html"
    if not index.exists():
        return JSONResponse({"detail": "Frontend not built"}, status_code=503)
    return FileResponse(index)


app.include_router(router=routes.router)
