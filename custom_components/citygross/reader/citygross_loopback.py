"""Short-lived desktop transport. Only the paired HA browser can request a view."""

import json
import re
import secrets
import socket
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import ip_address
from socketserver import TCPServer
from threading import BoundedSemaphore, Lock, Timer
from time import monotonic
from urllib.parse import urlsplit


def _validate_origin(origin: str) -> None:
    """Accept an exact browser location.origin, with no URL path or user info."""
    url = urlsplit(origin)
    host = url.hostname or ""
    try:
        address = ip_address(host)
    except ValueError:
        labels = host.split(".")
        if (
            len(host) > 253
            or labels[-1].isdigit()
            or any(
                not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label)
                for label in labels
            )
        ):
            raise ValueError("Invalid host") from None
        local = host == "localhost"
    else:
        local = address.is_loopback
        if "%" in host:
            raise ValueError("Invalid host")
        host = f"[{address}]" if address.version == 6 else str(address)
    if url.scheme != "https" and not (local and url.scheme == "http"):
        raise ValueError("Use HTTPS or a local test origin")
    port = url.port
    default = 443 if url.scheme == "https" else 80
    suffix = f":{port}" if port and port != default else ""
    if origin != f"{url.scheme}://{host}{suffix}":
        raise ValueError("Use the exact browser origin, without a path")


class _Bridge(ThreadingHTTPServer):
    """One reader at a time. A second connection can revoke a pending read."""

    allow_reuse_address = False

    def __init__(self, origin: str, read: Callable[[], dict], lifetime: int):
        self.origin = origin
        self.read = read
        self.pairing_key = secrets.token_urlsafe(24)
        self.expires = monotonic() + lifetime
        self.revoked = False
        self.publish = Lock()
        self.reading = Lock()
        self.slots = BoundedSemaphore(6)
        super().__init__(("127.0.0.1", 0), _Handler)

    def server_bind(self) -> None:
        # Reserve the Windows port exclusively and skip HTTPServer's name lookup.
        if exclusive := getattr(socket, "SO_EXCLUSIVEADDRUSE", None):
            self.socket.setsockopt(socket.SOL_SOCKET, exclusive, 1)
        TCPServer.server_bind(self)
        self.server_name = str(self.server_address[0])
        self.server_port = self.server_address[1]

    def active(self) -> bool:
        return not self.revoked and monotonic() < self.expires

    def serve_forever(self, poll_interval: float = 0.1) -> None:
        timeout = Timer(max(0, self.expires - monotonic()), self.shutdown)
        timeout.daemon = True
        timeout.start()
        try:
            super().serve_forever(poll_interval)
        finally:
            timeout.cancel()
            self.server_close()

    def revoke(self) -> None:
        with self.publish:
            self.revoked = True
            self.pairing_key = ""

    def shutdown(self) -> None:
        self.revoke()
        super().shutdown()

    def server_close(self) -> None:
        self.revoke()
        super().server_close()

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()

    def handle_error(self, request, client_address):
        # A disconnect or bad request must not produce private tracebacks.
        pass


class _Handler(BaseHTTPRequestHandler):
    server: _Bridge
    timeout = 3

    def log_message(self, format, *args):
        pass

    def send_error(self, code, message=None, explain=None):
        # Never echo the request line or the server version.
        self._reply(403)

    def _reply(self, status: int, body: bytes = b"", *, cors: bool = False) -> None:
        self.close_connection = True
        self.send_response_only(status)
        self.send_header("Connection", "close")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Vary", "Origin")
        if cors:
            self.send_header("Access-Control-Allow-Origin", self.server.origin)
            if self.command == "OPTIONS":
                self.send_header("Access-Control-Allow-Methods", "POST")
                self.send_header("Access-Control-Allow-Headers", "Authorization")
                if "Access-Control-Request-Private-Network" in self.headers:
                    self.send_header("Access-Control-Allow-Private-Network", "true")
            elif status in (200, 429, 503):
                # The reader may already have been running for several minutes
                # before the user connects. Never grant a new ten-minute window.
                remaining = max(0, int((self.server.expires - monotonic()) * 1000))
                self.send_header(
                    "Access-Control-Expose-Headers", "X-Reader-Lifetime-Ms"
                )
                self.send_header("X-Reader-Lifetime-Ms", str(remaining))
        if status != 204:
            self.send_header("Content-Length", str(len(body)))
        if body:
            self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        if body:
            self.wfile.write(body)

    def _allowed(self) -> bool:
        # BaseHTTPRequestHandler normalizes a leading double slash.
        return (
            self.path in ("/read", "/close")
            and self.requestline.split()[1] == self.path
            and not self.headers.defects
            and self.headers.get_all("Host") == [f"127.0.0.1:{self.server.server_port}"]
            and self.headers.get_all("Origin") == [self.server.origin]
            and self.headers.get_all("Content-Length") in (None, ["0"])
            and not any(
                k in self.headers for k in ("Transfer-Encoding", "Cookie", "Expect")
            )
            and self.server.active()
        )

    def do_OPTIONS(self) -> None:
        requested = self.headers.get_all("Access-Control-Request-Headers", [])
        if (
            not self._allowed()
            or self.headers.get_all("Access-Control-Request-Method") != ["POST"]
            or [header.lower() for header in requested] != ["authorization"]
            or self.headers.get_all("Access-Control-Request-Private-Network")
            not in (None, ["true"])
        ):
            self._reply(403)
            return
        self._reply(204, cors=True)

    def do_POST(self) -> None:
        if not self._allowed():
            self._reply(403)
            return
        credentials = self.headers.get_all("Authorization", [])
        if (
            len(credentials) != 1
            or not credentials[0].isascii()
            or not secrets.compare_digest(
                credentials[0], "Bearer " + self.server.pairing_key
            )
        ):
            self._reply(403, cors=True)
            return
        if self.path == "/close":
            self.server.revoke()
            try:
                self._reply(204, cors=True)
            finally:
                self.server.shutdown()
            return
        if not self.server.reading.acquire(blocking=False):
            self._reply(429, cors=True)
            return
        try:
            if not self.server.active():
                self._reply(403)
                return
            status = 200
            try:
                result = self.server.read()
                if not isinstance(result, dict):
                    raise TypeError
                body = json.dumps(result, allow_nan=False, ensure_ascii=False).encode()
                if len(body) > 256 * 1024:
                    raise ValueError
            except Exception:  # noqa: BLE001 - never echo or log reader exceptions.
                status, body = 503, b'{"state":"unavailable"}'
            with self.server.publish:
                if self.server.active():
                    self._reply(status, body, cors=True)
                else:
                    self._reply(403)
        finally:
            self.server.reading.release()


def create_bridge(
    origin: str, read: Callable[[], dict], *, lifetime: int = 600
) -> _Bridge:
    """Bind only IPv4 loopback. The caller supplies a sanitized foreground read."""
    _validate_origin(origin)
    if type(lifetime) is not int or not 1 <= lifetime <= 600:
        raise ValueError("Lifetime must be 1–600 seconds")
    return _Bridge(origin, read, lifetime)
