#!/usr/bin/env python3
"""Local relay for MyPertamina price and location feeds.

MyPertamina serves prices, SPBU, LPG, EV, and Bright data through a CloudFront
distribution that returns 403 outside Indonesia. GitHub-hosted runners cannot
reach it. This relay runs on an Indonesian machine, is exposed through a
Cloudflare Tunnel, and lets the sync workflow fetch the feeds from there.

Run from the repository root:

    $env:LOCATION_RELAY_TOKEN = "<token>"
    python scripts/location-relay.py

The relay binds to 127.0.0.1 only and requires the token in ``x-relay-token``
(or ``Authorization: Bearer``). It only proxies the known price and location
paths; it is not a general-purpose proxy.
"""
from __future__ import annotations

import argparse
import hmac
import json
import os
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

UPSTREAM = "https://api.web.mypertamina.id"
ALLOWED_PATHS = (
    "/price",
    "/v2/price",
    "/channel",
    "/spbu",
    "/lpg-locations",
    "/bright-store",
    "/bright-cafe",
)

UPSTREAM_HEADERS = {
    "accept": "application/json, text/plain, */*",
    "accept-language": "en-US,en;q=0.9",
    "referer": "https://mypertamina.id/",
    "user-agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
}


class RelayServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address, token: str):
        super().__init__(address, RelayHandler)
        self.token = token


class RelayHandler(BaseHTTPRequestHandler):
    server_version = "BensinRelay/1.1"

    def log_message(self, fmt: str, *args) -> None:
        sys.stdout.write("%s %s\n" % (self.log_date_time_string(), fmt % args))
        sys.stdout.flush()

    def _authorized(self) -> bool:
        supplied = self.headers.get("x-relay-token") or ""
        if not supplied:
            auth = self.headers.get("authorization") or ""
            if auth.lower().startswith("bearer "):
                supplied = auth[7:].strip()
        return hmac.compare_digest(supplied, self.server.token)

    def _allowed(self, path: str) -> bool:
        return any(path == prefix or path.startswith(prefix + "/") for prefix in ALLOWED_PATHS)

    def _send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("content-type", content_type)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_HEAD(self) -> None:
        self.do_GET()

    def do_GET(self) -> None:
        parsed = urlsplit(self.path)
        if parsed.path == "/health":
            self._send(200, b"ok", "text/plain")
            return
        if not self._authorized():
            self._send(401, b"unauthorized", "text/plain")
            return
        if not self._allowed(parsed.path):
            self._send(404, b"not found", "text/plain")
            return

        url = UPSTREAM + parsed.path
        if parsed.query:
            url += "?" + parsed.query
        request = urllib.request.Request(url, headers=UPSTREAM_HEADERS)
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                self._send(
                    response.status,
                    response.read(),
                    response.headers.get("content-type", "application/json"),
                )
        except urllib.error.HTTPError as exc:
            self._send(
                exc.code,
                exc.read(),
                exc.headers.get("content-type", "application/json"),
            )
        except Exception as exc:  # noqa: BLE001 - relay boundary
            payload = json.dumps(
                {"status": "error", "message": str(exc)}
            ).encode("utf-8")
            self._send(502, payload, "application/json")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8787)
    args = parser.parse_args()

    token = os.environ.get("LOCATION_RELAY_TOKEN", "").strip()
    if not token:
        parser.error("LOCATION_RELAY_TOKEN is required")

    server = RelayServer((args.host, args.port), token)
    print(f"MyPertamina relay listening on http://{args.host}:{args.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
