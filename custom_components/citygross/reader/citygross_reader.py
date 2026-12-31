"""Foreground-only desktop reader for a dedicated City Gross Play emulator.

This program runs on the browser computer, never in the Home Assistant server.
Only an explicit request from the paired browser reads the current screen.
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import unicodedata
from collections.abc import Callable
from datetime import date
from pathlib import Path
from time import monotonic
from typing import TYPE_CHECKING, NamedTuple
from xml.etree import ElementTree as ET

if TYPE_CHECKING or __package__:
    from .citygross_loopback import _validate_origin, create_bridge
else:
    from citygross_loopback import _validate_origin, create_bridge


PACKAGE = "se.radx.citygross"
AVD_NAME = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}")
MAX_SCREEN = 1024 * 1024
UNSAFE = re.compile(
    r"//|www\.|[<>@]|(?:\d[\s-]?){5}|\b(?:\w*(?:kod|code)(?:en)?|pin|lösenord|inlösen|voucher\s*(?:id|nbr))\b"
    r"|\b(?:https?|tel|data|mailto|sms|javascript):|\b[\w.-]+\.[a-z]{2,}\b",
    re.IGNORECASE,
)
NUMBER = re.compile(r"[0-9]{1,4}(?:[.,][0-9]{1,3})?")
UNIT = re.compile(
    r"st|stycken|kg|hg|g|l|liter|ml|dl|cl|msk|tsk|krm|pkt|fp|förp|påse|pack",
    re.IGNORECASE,
)
# Unrecognised or scrolled-off section names are not evidence of an open row.
OPEN_SECTIONS = frozenset(
    {
        "Bageri",
        "Bröd",
        "Deli",
        "Dryck",
        "Fisk",
        "Frukt",
        "Frukt & grönt",
        "Frys",
        "Fryst",
        "Kött",
        "Mejeri",
        "Skafferi",
        "Övrigt",
    }
)
VALID = re.compile(r"Giltig till (\d{4}-\d{2}-\d{2})")
FOCUS = (
    "dumpsys window | grep 'mCurrentFocus=' | "
    r"grep -E ' se\.radx\.citygross/[^ ]+' >/dev/null && echo foreground"
)


class Unavailable(Exception):
    """No confirmed foreground data. Never include private text in the error."""


def _safe(value: str, limit: int = 255) -> str:
    if (
        not value.strip()
        or len(value) > limit
        or UNSAFE.search(value)
        or any(unicodedata.category(c).startswith("C") for c in value)
    ):
        raise Unavailable
    return value.strip()


def _label(node: ET.Element) -> str:
    return (node.get("text") or node.get("content-desc") or "").strip()


def _list_label(node: ET.Element) -> str:
    """Ignore a group's accessibility echo, retaining its individual fields."""
    label = _label(node)
    if not label or node.get("text") or not len(node):
        return label
    children = [text for child in node if (text := _label(child))]
    # Play 7.6.35 repeats the title and item name on the enclosing button.
    # Its quantity button also announces e.g. "1, st" above two text fields.
    if children and label in (children[0], ", ".join(children)):
        return ""
    return label


_TABS = {"Startsida", "Erbjudanden", "Inköpslistor", "Butiker", "Mina sidor"}


def _tab_content(root: ET.Element) -> ET.Element | None:
    """Return the single visible scroll container on a main tab."""
    nav = _TABS.copy()
    scrolls = []
    for node in root.iter("node"):
        nav.discard(_label(node))
        if node.get("class") == "android.widget.ScrollView":
            scrolls.append(node)
    if nav or len(scrolls) != 1 or len(scrolls[0]) != 1:
        return None
    return scrolls[0][0]


def _store_header(root: ET.Element, heading: str) -> bool:
    """Require the store and following section together on the home screen."""
    content = _tab_content(root)
    if content is None:
        return False
    fields = [
        _label(n)
        for n in content
        if n.get("class") == "android.widget.TextView" and _label(n)
    ]
    return (
        len(fields) >= 5
        and fields[0].startswith(("Hej ", "Hej,"))
        and any(s in fields[2].casefold() for s in ("öppet", "stängt"))
        and fields[4] == heading
    )


def _list_overview(root: ET.Element) -> bool:
    """Recognize the create-list prompt, never infer an account list count."""
    content = _tab_content(root)
    if content is None or len(content) != 1 or len(content[0]) != 2:
        return False
    prompt, decoration = content[0]
    if (
        prompt.get("class") != "android.widget.TextView"
        or len(prompt)
        or not _label(prompt).casefold().startswith("här kan du skapa inköpslistor ")
        or len(decoration)
        or _label(decoration)
        or any(n.get("clickable") == "true" for n in content.iter())
    ):
        return False
    heading_count = 0
    create = False
    for node in root.iter("node"):
        if node is prompt:
            continue
        label = _label(node)
        if label == "Inköpslistor" and node.get("class") == "android.widget.TextView":
            heading_count += 1
        if label == "Skapa inköpslista" and node.get("clickable") == "true":
            create = True
        if label and label not in _TABS and label != "Skapa inköpslista":
            return False
    return heading_count == 2 and create


def _coupons(root: ET.Element, today: date) -> dict:
    # Each supported card has a title, optional description, availability date
    # and a distinct footer. Never flatten a screen containing codes or identity.
    cards = []
    active_section = False
    for node in root.iter("node"):
        label = _label(node)
        if label == "Personliga rabatter":
            active_section = True
        elif label == "Veckans bästa" or label.startswith("Sparat med PRIO"):
            break
        if not active_section or len(node) < 2:
            continue
        # A wrapper around an entire card is not itself a card. Require the
        # label directly in the first field of a separate two-field footer.
        info, footer = node[0], node[-1]
        if not len(footer) or _label(footer[0]) != "Personlig kod":
            continue
        if len(node) != 2 or len(footer) != 2 or len(footer[0]) or len(footer[1]):
            raise Unavailable
        lines = [_label(n) for n in info.iter("node") if _label(n)]
        if not lines or lines[-1].startswith("Använd "):
            continue
        if len(lines) not in (2, 3) or not (match := VALID.fullmatch(lines[-1])):
            raise Unavailable
        if any(s.startswith(("Använd ", "Giltig till ")) for s in lines[:-1]):
            raise Unavailable
        try:
            expiry = date.fromisoformat(match[1])
        except ValueError:
            raise Unavailable from None
        if expiry < today:
            continue
        cards.append(
            {
                "title": _safe(lines[0]),
                "description": _safe(lines[1], 512) if len(lines) == 3 else "",
                "expires": expiry.isoformat(),
            }
        )
    if not 1 <= len(cards) <= 30:
        raise Unavailable
    return {"state": "offers", "offers": cards}


def _list(root: ET.Element) -> dict:
    scrolls = [
        n for n in root.iter("node") if n.get("class") == "android.widget.ScrollView"
    ]
    if len(scrolls) != 1:
        raise Unavailable
    scroll = scrolls[0]
    headings = []
    for node in root.iter("node"):
        if node is scroll:
            break
        label = _list_label(node)
        if label and label not in ("Lägg till produkt", "Tillbaka", "Dela"):
            headings.append(label)
    if len(headings) != 1:
        raise Unavailable
    title = _safe(headings[0])
    items = []
    section: bool | None = None

    def visit(node: ET.Element) -> None:
        nonlocal section
        if node.get("clickable") == "true":
            parts = [text for n in node.iter("node") if (text := _list_label(n))]
            if len(parts) == 1:
                parts = parts[0].split(", ")
            if not parts:
                return
            if len(parts) < 3 or not (
                NUMBER.fullmatch(parts[-2]) and UNIT.fullmatch(parts[-1])
            ):
                raise Unavailable
            items.append(
                {
                    "name": _safe(", ".join(parts[:-2])),
                    "quantity": parts[-2].replace(".", ","),
                    "unit": parts[-1],
                    "checked": section,
                }
            )
            return
        if node.get("class") == "android.widget.TextView" and _label(node):
            if section:
                # The app places checked products in its final section.
                raise Unavailable
            heading = _label(node)
            section = (
                True
                if heading == "Handlat"
                else (False if heading in OPEN_SECTIONS else None)
            )
        for child in node:
            visit(child)

    visit(scroll)
    if not 1 <= len(items) <= 200:
        raise Unavailable
    return {"state": "list", "title": title, "items": items}


def read_view(xml: bytes, today: date) -> dict:
    """Return display data only from an unambiguous supported app view."""
    if len(xml) > MAX_SCREEN or b"<!" in xml or b"\0" in xml:
        raise Unavailable
    # Android 15 prints "hierchary" and appends the message directly to XML.
    raw = re.sub(rb"UI (?:hierarchy|hierchary) dumped to: /dev/tty$", b"", xml.strip())
    try:
        root = ET.fromstring(raw.decode("utf-8"))
    except (ValueError, ET.ParseError, LookupError):
        raise Unavailable from None
    if root.tag != "hierarchy" or len(root) != 1:
        raise Unavailable
    prio = personal = product = welcome = card_fragment = False
    for node in root[0].iter():
        if (
            node.tag != "node"
            or node.get("package") != PACKAGE
            or node.get("password") == "true"
            or node.get("class") == "android.widget.EditText"
            or node.get("visible-to-user") == "false"
            or node.get("bounds") == "[0,0][0,0]"
        ):
            raise Unavailable
        label = _label(node)
        if label in ("Logga in", "Försök igen", "Något gick fel", "Laddar"):
            raise Unavailable
        prio |= label.casefold() == "mitt prio"
        personal |= label == "Personliga rabatter"
        welcome |= label == "Veckans bästa"
        product |= label == "Lägg till produkt"
        card_fragment |= label.startswith(("Personlig kod", "Giltig till ", "Använd "))
    if (
        personal
        and not product
        and (prio or welcome or _store_header(root, "Personliga rabatter"))
    ):
        return _coupons(root, today)
    if (
        welcome
        and not (prio or personal or product or card_fragment)
        and _store_header(root, "Veckans bästa")
    ):
        # A visible gap in this view says nothing about network success,
        # eligibility, or whether the account has offers elsewhere.
        return {"state": "no_visible_offers"}
    if product and not prio and not personal and not welcome:
        return _list(root)
    if not (prio or personal or product or welcome or card_fragment) and _list_overview(
        root
    ):
        return {"state": "list_overview"}
    raise Unavailable


def only_emulator(devices: bytes) -> str:
    """Refuse ambiguity. Physical devices are never selected."""
    emulators = [
        line.split()
        for line in devices.splitlines()
        if line.lstrip().startswith(b"emulator-")
    ]
    if len(emulators) != 1:
        raise Unavailable
    target = emulators[0]
    if (
        len(target) < 2
        or not re.fullmatch(rb"emulator-\d{4,5}", target[0])
        or target[1] != b"device"
    ):
        raise Unavailable
    return target[0].decode("ascii")


class _Target(NamedTuple):
    serial: str
    transport: str | None


def _target(devices: bytes) -> _Target:
    """Track reconnects where adb supplies a transport ID, never a phone's ID."""
    serial = only_emulator(devices)
    row = next(
        line for line in devices.splitlines() if line.lstrip().startswith(b"emulator-")
    )
    ids = [part for part in row.split()[2:] if part.startswith(b"transport_id:")]
    if not ids:
        return _Target(serial, None)
    if len(ids) != 1 or devices.split().count(ids[0]) != 1:
        raise Unavailable
    transport = ids[0].removeprefix(b"transport_id:")
    if not re.fullmatch(rb"[1-9]\d{0,19}", transport) or int(transport) >= 2**64:
        raise Unavailable
    return _Target(serial, transport.decode("ascii"))


def _play_emulator(
    run: Callable[..., bytes], avd: str | None = None, pinned: _Target | None = None
) -> tuple[_Target, str]:
    """Verify a single Play emulator without inspecting its screen."""
    target = _target(run("devices", "-l"))
    if avd is None and target.transport is None:
        # A name and port may both be reused after a reconnect at the prompt.
        raise Unavailable
    if pinned is not None and pinned != target:
        raise Unavailable
    serial = target.serial

    reply = (
        run("-s", serial, "emu", "avd", "name").replace(b"\r\r\n", b"\n").splitlines()
    )
    if len(reply) != 2 or reply[1] != b"OK":
        raise Unavailable
    name = reply[0].decode("ascii", "replace")
    if (
        not AVD_NAME.fullmatch(name)
        or (avd is not None and name != avd)
        or run("-s", serial, "shell", "getprop", "ro.kernel.qemu").strip() != b"1"
        or run("-s", serial, "shell", "pm", "list", "packages", "-i", PACKAGE).split()
        != [b"package:se.radx.citygross", b"installer=com.android.vending"]
    ):
        raise Unavailable
    return target, name


def capture(
    run: Callable[..., bytes], avd: str, *, pinned: _Target | None = None
) -> dict:
    """Check the emulator, Play installation and foreground on every read."""
    target, _ = _play_emulator(run, avd, pinned)
    # A serial is an emulator port that can be reused between focus and dump.
    # Never retry a failed transport by serial. Only legacy manual mode can
    # reach this point without a transport ID.
    selector = ("-t", target.transport) if target.transport else ("-s", target.serial)

    def call(*args: str) -> bytes:
        return run(*selector, *args).strip()

    if call("shell", FOCUS) != b"foreground":
        raise Unavailable
    raw = call("exec-out", "uiautomator", "dump", "/dev/tty")
    if call("shell", FOCUS) != b"foreground":
        raise Unavailable
    # Use Android's time zone database even on desktops without tzdata.
    # Read after capture so a slow screen dump can cross Swedish midnight.
    stamp = call("shell", "TZ=Europe/Stockholm date +%F")
    if not re.fullmatch(rb"[0-9]{4}-[0-9]{2}-[0-9]{2}", stamp):
        raise Unavailable
    try:
        today = date.fromisoformat(stamp.decode("ascii"))
    except ValueError:
        raise Unavailable from None
    if pinned is not None and _target(run("devices", "-l")) != pinned:
        raise Unavailable
    return read_view(raw, today)


def _adb_runner(
    adb: Path, active: Callable[[], bool] | None = None
) -> Callable[..., bytes]:
    """Bound each discovery or paired read by a single deadline."""
    deadline = monotonic() + 12

    def run(*command: str) -> bytes:
        remaining = deadline - monotonic()
        if remaining <= 0 or (active is not None and not active()):
            raise Unavailable
        return subprocess.run(
            [str(adb), "-H", "127.0.0.1", "-P", "5037", *command],
            timeout=min(remaining, 9),
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            check=True,
        ).stdout

    return run


def read_emulator(
    adb: Path, avd: str, active: Callable[[], bool], *, pinned: _Target | None = None
) -> dict:
    """Keep the entire foreground check and read inside the UI's deadline."""
    return capture(_adb_runner(adb, active), avd, pinned=pinned)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Läs en öppen City Gross-vy på en separat Android-emulator."
    )
    parser.add_argument(
        "--ha-origin", required=True, help="HA:s HTTPS-adress utan sökväg"
    )
    parser.add_argument(
        "--avd", help="Ange emulatorns namn eller bekräfta det i terminalen."
    )
    parser.add_argument(
        "--adb", type=Path, help="Absolut sökväg till Android SDK:s adb"
    )
    args = parser.parse_args()
    default_sdk = Path(os.environ.get("LOCALAPPDATA", "")) / "Android" / "Sdk"
    sdk = Path(
        os.environ.get("ANDROID_HOME")
        or os.environ.get("ANDROID_SDK_ROOT")
        or default_sdk
    )
    adb = args.adb or sdk / "platform-tools" / ("adb.exe" if os.name == "nt" else "adb")
    if not (adb.is_absolute() and adb.is_file() and adb.name in ("adb.exe", "adb")):
        parser.error("Ange en absolut sökväg till Android SDK:s adb med --adb.")
    avd = args.avd
    if avd is not None and not AVD_NAME.fullmatch(avd):
        parser.error("Ogiltigt namn på emulatorn.")
    if (
        not sys.stdout
        or not sys.stdout.isatty()
        or (avd is None and (not sys.stdin or not sys.stdin.isatty()))
    ):
        parser.error("Kör läsaren i ett eget terminalfönster utan omdirigering.")
    try:
        _validate_origin(args.ha_origin)
    except ValueError:
        parser.error(
            "Ange HA-adressen utan sökväg, till exempel https://ha.example.org"
        )

    pinned = None
    if avd is None:
        try:
            pinned, avd = _play_emulator(_adb_runner(adb))
            # input(prompt) can send the emulator name to redirected stderr.
            print(
                f"Använd emulatorn {avd} för {args.ha_origin}? "
                "Skriv ja och tryck på Retur. ",
                end="",
                flush=True,
            )
            answer = sys.stdin.readline()
            if answer.strip().casefold() != "ja":
                print("Avbrutet. Ingen anslutning öppnades.")
                return 1
            # A user can spend minutes at the prompt. Detect a switched emulator.
            _play_emulator(_adb_runner(adb), avd, pinned)
        except KeyboardInterrupt:
            print("Avbrutet. Ingen anslutning öppnades.")
            return 1
        except (OSError, UnicodeError, subprocess.SubprocessError, Unavailable):
            parser.error(
                "Kontrollera att exakt en emulator körs och att City Gross "
                "är installerad från Google Play. För äldre Android SDK "
                "Platform Tools kan du ange emulatorns namn med --avd NAMN."
            )

    try:
        bridge = create_bridge(
            args.ha_origin,
            lambda: read_emulator(adb, avd, bridge.active, pinned=pinned),
        )
    except (ValueError, OSError):
        parser.error("Kontrollera HA-adressen och att datorn kan öppna en lokal port.")
    with bridge:
        print(
            "Öppna en inköpslista eller visa personliga rabatter på Startsida i City Gross."
        )
        print("Ange koden bara i City Gross-panelen på", args.ha_origin)
        print(f"Kopplingskod: {bridge.server_port}.{bridge.pairing_key}")
        print("Aktiv i högst tio minuter. Avsluta direkt med Ctrl+C.")
        try:
            bridge.serve_forever()
        except KeyboardInterrupt:
            pass
    print("Läsaren är stängd.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
