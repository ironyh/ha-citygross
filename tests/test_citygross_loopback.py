"""Use real IPv4 loopback, a synthetic reader and short-lived pairing keys."""

import contextlib
import io
import json
import socket
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from pathlib import Path
from runpy import run_path
from unittest.mock import Mock, patch

create_bridge = run_path(
    str(
        Path(__file__).parents[1]
        / "custom_components/citygross/reader/citygross_loopback.py"
    )
)["create_bridge"]

ORIGIN = "https://ha.example.org:8123"
DATA = {"state": "available", "items": ["Ägg"]}


class BridgeTests(unittest.TestCase):
    def setUp(self):
        self.read = Mock(return_value=DATA)

    def start(self, lifetime=600):
        self.server = create_bridge(ORIGIN, self.read, lifetime=lifetime)
        self.addCleanup(self.server.server_close)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.thread.join, 2)
        self.addCleanup(self.server.shutdown)
        self.auth = "Bearer " + self.server.pairing_key

    def request(self, method="POST", path="/read", headers=(), body=b"", *, timeout=3):
        conn = HTTPConnection("127.0.0.1", self.server.server_port, timeout=timeout)
        try:
            conn.putrequest(method, path, skip_host=True)
            for name, value in headers:
                conn.putheader(name, value)
            conn.endheaders(body)
            result = conn.getresponse()
            return result.status, result.headers, result.read()
        finally:
            conn.close()

    def headers(self, **overrides):
        headers = {
            "Host": f"127.0.0.1:{self.server.server_port}",
            "Origin": ORIGIN,
            "Authorization": self.auth,
            **overrides,
        }
        return [(k, v) for k, v in headers.items() if v is not None]

    def test_strict_browser_origin(self):
        for origin in (
            "*",
            "null",
            "",
            "ha.example.org",
            "http://ha.example.org",
            "http://localhost.evil",
            "http://192.168.1.1",
            "https://",
            "https://user:pass@host",
            "https://host/",
            "https://host?key",
            "https://host#fragment",
            "https://host:",
            "https://host:0",
            "https://host:65536",
            "https://host\\other",
            "https://host%2fother",
            "https://example.org\r\nX-A: injected",
            "https://host\t",
            "https://*",
        ):
            with self.subTest(origin=origin), self.assertRaises(ValueError):
                create_bridge(origin, self.read)
        keys = set()
        for origin in (
            "http://localhost:8123",
            "http://127.0.0.1:8123",
            "http://[::1]:8123",
            "https://ha.local",
            "https://192.168.1.1",
        ):
            with (
                self.subTest(origin=origin),
                patch.object(
                    socket, "getfqdn", side_effect=AssertionError("Name lookup")
                ),
                create_bridge(origin, self.read) as server,
            ):
                self.assertEqual(server.server_address[0], "127.0.0.1")
                self.assertNotIn(server.pairing_key, keys)
                keys.add(server.pairing_key)
                self.assertRegex(server.pairing_key, r"^[A-Za-z0-9_-]{32}$")
                if exclusive := getattr(socket, "SO_EXCLUSIVEADDRUSE", None):
                    self.assertTrue(
                        server.socket.getsockopt(socket.SOL_SOCKET, exclusive)
                    )
        for lifetime in (0, -1, 120000, True, float("inf")):
            with self.subTest(lifetime=lifetime), self.assertRaises(ValueError):
                create_bridge(ORIGIN, self.read, lifetime=lifetime)

    def test_preflight_has_no_side_effects(self):
        self.start()
        checks = {
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization",
            "Access-Control-Request-Private-Network": "true",
        }
        headers = self.headers(Authorization=None, **checks)
        for path in ("/read", "/close"):
            status, reply, data = self.request("OPTIONS", path, headers)
            self.assertEqual((status, data), (204, b""))
            self.assertEqual(reply["Access-Control-Allow-Origin"], ORIGIN)
            self.assertEqual(reply["Access-Control-Allow-Methods"], "POST")
            self.assertEqual(
                reply["Access-Control-Allow-Headers"].lower(), "authorization"
            )
            self.assertEqual(reply["Access-Control-Allow-Private-Network"], "true")
            self.assertNotIn("Access-Control-Allow-Credentials", reply)
            self.assertEqual(reply["Cache-Control"], "no-store")
        for name, value in (
            ("Origin", "https://other.invalid"),
            ("Access-Control-Request-Method", "GET"),
            ("Access-Control-Request-Headers", "authorization,x-custom"),
            ("Access-Control-Request-Private-Network", "false"),
        ):
            invalid = self.headers(Authorization=None, **{**checks, name: value})
            status, reply, _ = self.request("OPTIONS", "/read", invalid)
            self.assertEqual(status, 403)
            self.assertNotIn("Access-Control-Allow-Origin", reply)
        self.read.assert_not_called()

    def test_rejects_bad_requests_before_reading(self):
        self.start()
        for changes in (
            {"Origin": None},
            {"Origin": ORIGIN + ".evil"},
            {"Origin": "null"},
            {"Host": None},
            {"Host": "localhost"},
            {"Cookie": "unwanted=yes"},
            {"Transfer-Encoding": "chunked"},
            {"Content-Length": "1"},
            {"Content-Length ": "1"},
            {"Expect": "100-continue"},
        ):
            with self.subTest(header=next(iter(changes))):
                status, reply, data = self.request(headers=self.headers(**changes))
                self.assertEqual((status, data), (403, b""))
                self.assertEqual(reply["Cache-Control"], "no-store")
                self.assertNotIn("Access-Control-Allow-Origin", reply)
        # A paired-origin browser must be able to distinguish a bad key from offline.
        for key in (None, "Bearer bogus", "Bearer \xe4"):
            status, reply, data = self.request(headers=self.headers(Authorization=key))
            self.assertEqual((status, data), (403, b""))
            self.assertEqual(reply["Access-Control-Allow-Origin"], ORIGIN)
        for name, value in self.headers() + [("Content-Length", "0")]:
            duplicates = self.headers(**{"Content-Length": "0"}) + [(name, value)]
            self.assertEqual(self.request(headers=duplicates)[0], 403)
        for method, path in (
            ("GET", "/read"),
            ("HEAD", "/read"),
            ("PUT", "/read"),
            ("POST", "//read"),
            ("POST", "/read?token=bogus"),
            ("POST", "/anything"),
            ("POST", "http://example.org/read"),
        ):
            status, reply, data = self.request(method, path, self.headers())
            self.assertEqual((status, data), (403, b""))
            self.assertNotIn("Location", reply)
        self.assertEqual(
            self.request(path="/close", headers=self.headers(Authorization=None))[0],
            403,
        )
        self.read.assert_not_called()
        self.assertEqual(self.request(headers=self.headers())[0], 200)

    def test_reads_fresh_data_without_logging_or_caching(self):
        self.start()
        out = io.StringIO()
        self.read.side_effect = [
            DATA,
            {"state": "empty"},
            RuntimeError("private"),
            None,
            {"value": float("nan")},
            {"value": "a" * 262144},
        ]
        with contextlib.redirect_stderr(out), contextlib.redirect_stdout(out):
            self.request("GET", "/read?ignored=private", self.headers())
            for expected, status in (
                (DATA, 200),
                ({"state": "empty"}, 200),
                *[({"state": "unavailable"}, 503)] * 4,
            ):
                code, reply, data = self.request(
                    headers=self.headers(**{"Content-Length": "0"})
                )
                self.assertEqual(code, status)
                self.assertEqual(json.loads(data), expected)
                self.assertEqual(reply["Access-Control-Allow-Origin"], ORIGIN)
                self.assertEqual(reply["Cache-Control"], "no-store")
                self.assertNotIn("Set-Cookie", reply)
                self.assertEqual(
                    reply["Access-Control-Expose-Headers"], "X-Reader-Lifetime-Ms"
                )
                self.assertGreater(int(reply["X-Reader-Lifetime-Ms"]), 0)
                self.assertLessEqual(int(reply["X-Reader-Lifetime-Ms"]), 600_000)
                self.assertNotIn("Server", reply)
                self.assertNotIn(self.server.pairing_key, str(reply))
        self.assertEqual(out.getvalue(), "")
        self.assertEqual(self.read.call_count, 6)

    def slow_read(self):
        entered = threading.Event()
        self.release = threading.Event()

        def delayed():
            entered.set()
            self.release.wait(15)
            return DATA

        self.read.side_effect = delayed
        # Propagate client errors instead of losing them in a worker thread.
        pool = self.enterContext(ThreadPoolExecutor(max_workers=1))
        self.addCleanup(self.release.set)
        # Match the browser's transport timeout, independently of key lifetime.
        self.pending = pool.submit(self.request, headers=self.headers(), timeout=15)
        self.assertTrue(entered.wait(3))

    def assert_pending_denied(self):
        self.release.set()
        status, _, data = self.pending.result(timeout=5)
        self.assertEqual((status, data), (403, b""))
        self.read.assert_called_once_with()

    def assert_revoked(self):
        self.thread.join(8)
        self.assertFalse(self.thread.is_alive())
        self.assert_pending_denied()

    def test_deadline_blocks_new_and_pending_reads_before_timer_shutdown(self):
        self.start()
        self.slow_read()
        # Simulate reaching the deadline while the timer is still pending.
        with patch.dict(
            create_bridge.__globals__, monotonic=lambda: self.server.expires
        ):
            self.assertTrue(self.thread.is_alive())
            self.assertFalse(self.server.revoked)
            self.assertFalse(self.server.active())
            self.assertEqual(self.request(headers=self.headers())[0], 403)
            self.assert_pending_denied()

    def test_close_cancels_pending_read_and_stops_server(self):
        self.start()
        self.slow_read()
        self.assertEqual(self.request(headers=self.headers())[0], 429)
        code, reply, data = self.request(path="/close", headers=self.headers())
        self.assertEqual((code, data), (204, b""))
        self.assertEqual(reply["Access-Control-Allow-Origin"], ORIGIN)
        self.assert_revoked()

    def test_expiry_cancels_pending_read_and_stops_server(self):
        self.start(lifetime=1)
        self.slow_read()
        self.assert_revoked()
