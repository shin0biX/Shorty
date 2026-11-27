# 🔗 Shorty

A full-stack URL shortener built with **FastAPI and React**. Shorty goes beyond generating short links with **custom aliases, password protection, click analytics, rate limiting, and Redis caching**.

🌐 **Live Demo:** [shorty.ujjawalcodes.site](https://shorty.ujjawalcodes.site/)

---

## ✨ Features

* 🔗 **URL Shortening** — Turn long URLs into simple, shareable links
* ✏️ **Custom Aliases** — Choose your own short code or generate one automatically
* 🔒 **Password Protection** — Restrict access to sensitive links with salted scrypt hashes and throttled unlock attempts
* 🛰️ **Protected Analytics** — Aggregate metrics stay available while protected destinations are redacted
* 📊 **Click Analytics** — Track clicks, locations, devices, browsers, and operating systems
* ⚡ **Redis Caching** — Speed up URL lookups with database fallback
* 🛡️ **Rate Limiting** — Redis-backed creation, redirect, unlock, and analytics limits with a bounded local fallback
* ⚙️ **Background Processing** — Collect analytics without slowing down redirects
* 📱 **Responsive UI** — Works across desktop and mobile devices

---

## 🛠️ Tech Stack

| Area          | Technologies                |
| ------------- | --------------------------- |
| **Backend**   | FastAPI, Python, SQLAlchemy |
| **Frontend**  | React, Vite, CSS            |
| **Database**  | SQLite                      |
| **Caching**   | Redis                       |
| **Analytics** | user-agents, ip-api.com     |

---

## 🏗️ Architecture

Shorty separates the user interface, application logic, caching, and persistent storage:

```text
┌──────────────────┐
│  React Frontend  │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ FastAPI Backend  │
└───────┬─────┬────┘
        │     │
        ▼     ▼
┌──────────┐ ┌──────────┐
│  Redis   │ │  SQLite  │
│  Cache   │ │ Database │
└──────────┘ └──────────┘
        │
        ▼
 Background Analytics
```

---

### How it works

When a user creates a link, Shorty validates and stores the URL with either a **custom alias** or a generated **Base62 short code**.

When someone visits a short link:

1. Shorty checks Redis for a cached URL.
2. If it isn't cached, it falls back to the database.
3. Password-protected links require authentication before access.
4. Click analytics are processed in the background to keep redirects fast.
5. Frequently accessed links are cached for future requests.

---

## 🚀 Getting Started

### Prerequisites

* Python 3.11+
* Node.js 20.19+ or 22.12+
* Redis
* SQLite (included with Python)

### Frontend Setup

Build the frontend once so FastAPI can serve it:

```bash
cd frontend
npm ci
npm run build
cd ..
```

For frontend development with hot reload:

```bash
cd frontend
npm run dev
```

Vite proxies API and short-code requests to `http://127.0.0.1:8000` by default.
Set `VITE_BACKEND_URL` to override the proxy target.

### Backend Setup

```bash
git clone https://github.com/shin0biX/Shorty.git
cd Shorty

python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

pip install -r requirements.txt
export SHORTY_PUBLIC_URL=http://127.0.0.1:8000
uvicorn main:app --reload
```

The backend will be available at `http://127.0.0.1:8000`. If the frontend has
not been built, `/` returns a clear 503 response instead of crashing at import.

---

## 📡 API Overview

| Endpoint                      | Description                        |
| ----------------------------- | ---------------------------------- |
| `POST /shorten-link`          | Create a new shortened URL         |
| `GET /{short_code}`           | Redirect to the original URL       |
| `POST /unlock/{short_code}`   | Unlock a password-protected link   |
| `GET /analytics/{short_code}` | View analytics for a specific link |

FastAPI's interactive API documentation is disabled by default. Set
`SHORTY_ENABLE_DOCS=true` for local development to expose `/docs`, `/redoc`, and
`/openapi.json`.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `SHORTY_DATABASE_URL` | `sqlite:///shortner.db` | SQLAlchemy database URL |
| `SHORTY_REDIS_URL` | unset | Full Redis URL, including auth/TLS |
| `SHORTY_REDIS_HOST` / `SHORTY_REDIS_PORT` / `SHORTY_REDIS_DB` | `localhost` / `6379` / `0` | Redis connection when no URL is set |
| `SHORTY_REDIS_PASSWORD` / `SHORTY_REDIS_SSL` | unset / `false` | Redis auth and TLS |
| `SHORTY_REDIS_PREFIX` | `shorty` | Namespace for all Redis keys |
| `SHORTY_PUBLIC_URL` | request base URL | Optional fixed base URL used in generated links |
| `SHORTY_TRUSTED_PROXIES` | empty | Comma-separated proxy IPs allowed to supply `X-Forwarded-For` |
| `SHORTY_ALLOWED_ORIGINS` | localhost + production | Explicit CORS allowlist |
| `SHORTY_ALLOWED_HOSTS` | unset | Optional TrustedHost allowlist |
| `SHORTY_ENABLE_DOCS` | `false` | Expose FastAPI docs/OpenAPI routes |
| `SHORTY_MAX_LINKS` | `100000` | Global stored-link cap |
| `SHORTY_MAX_REQUEST_BYTES` | `16384` | Maximum HTTP request body size |
| `SHORTY_URL_CACHE_TTL` | `3600` | Short-code cache TTL in seconds |
| `SHORTY_ANALYTICS_TTL` | `2592000` | Analytics retention TTL in seconds |
| `VITE_API_BASE_URL` | same-origin | Optional split frontend/backend API origin |

Custom aliases must be 3-64 ASCII letters, numbers, hyphens, or underscores.
Reserved application names such as `docs`, `assets`, and `shorten-link` are
rejected. Generated codes use a separate random canonical namespace, so an alias
cannot hijack an existing generated link.

### Tests

```bash
pytest -q
cd frontend
npm test
npm run lint
npm run build
npm audit --audit-level=low
```

Backend tests use an isolated temporary SQLite database and fake Redis.

> **Security note:** older Git history may contain `shortner.db`. The file is
> now untracked and ignored, but previously cloned repositories can still
> recover its rows. Rotate protected-link passwords and any sensitive
> destination tokens that were stored there.



---

## 📁 Project Structure

```text
Shorty/
├── main.py              # FastAPI application entry point
├── models.py            # SQLAlchemy database models
├── database.py          # Database configuration, pragmas, and migrations
├── shorty_utils.py      # Base62, alias validation, and scrypt password helpers
├── routes/              # API routes and application logic
├── tests/               # Isolated backend regression suite
├── frontend/            # React frontend
│   ├── src/
│   └── package.json
├── requirements.txt     # Python dependencies
└── README.md
```

---

## 🔮 Future Improvements

Ideas I'd like to explore as the project evolves:

* 👤 User accounts and personal link dashboards
* 🌐 Custom domain support
* ⏳ Link expiration
* 📈 Enhanced analytics and trends
* 📱 QR code generation
* 🧪 Expanded browser/end-to-end test coverage
* 🐳 Docker support

---

<div align="center">

Built with **FastAPI** and **React** 🚀

⭐ If you found this project interesting, consider giving it a star!

</div>
