from __future__ import annotations

import os

from starlette.responses import JSONResponse


def _max_bytes() -> int:
    try:
        value = int(os.environ.get("SHORTY_MAX_REQUEST_BYTES", "16384"))
    except ValueError as exc:
        raise RuntimeError("SHORTY_MAX_REQUEST_BYTES must be a positive integer") from exc
    if value <= 0:
        raise RuntimeError("SHORTY_MAX_REQUEST_BYTES must be a positive integer")
    return value


class _BodyTooLarge(Exception):
    pass


class BodySizeLimitMiddleware:
    """Reject oversized HTTP bodies before FastAPI/Pydantic allocates them."""

    def __init__(self, app, max_bytes: int | None = None):
        self.app = app
        self.max_bytes = max_bytes or _max_bytes()

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        content_length = scope.get("headers", [])
        seen_content_length = False
        for name, value in content_length:
            if name.lower() == b"content-length":
                if seen_content_length:
                    # Duplicate length headers are ambiguous and can be used
                    # to evade size checks behind proxies.
                    await self._reject(scope, receive, send)
                    return
                seen_content_length = True
                try:
                    if int(value) > self.max_bytes:
                        await self._reject(scope, receive, send)
                        return
                except ValueError:
                    pass
                # Continue scanning remaining headers so a second Content-Length
                # (duplicate) is detected instead of being silently ignored.

        total = 0
        response_started = False

        async def limited_receive():
            nonlocal total
            message = await receive()
            if message.get("type") == "http.request":
                total += len(message.get("body", b""))
                if total > self.max_bytes:
                    raise _BodyTooLarge()
            return message

        async def limited_send(message):
            nonlocal response_started
            if message.get("type") == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.app(scope, limited_receive, limited_send)
        except _BodyTooLarge:
            if response_started:
                return
            await self._reject(scope, receive, send)

    async def _reject(self, scope, receive, send):
        response = JSONResponse({"detail": "Request body too large"}, status_code=413)
        await response(scope, receive, send)
