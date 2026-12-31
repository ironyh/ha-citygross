"""Exercise the companion against generated accessibility trees only."""

import io
import sys
import unittest
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch
from xml.etree import ElementTree as ET

READER = Path(__file__).parents[1] / "custom_components/citygross/reader"
with patch.object(sys, "path", [str(READER), *sys.path]):
    import citygross_reader as reader

TODAY = date(2026, 12, 27)
APP = "se.radx.citygross"


def node(text="", *children, role="TextView", **props):
    attrs = {
        "class": "android.widget." + role,
        "package": APP,
        "text": text,
        "bounds": "[10,15][380,190]",
        **props,
    }
    element = ET.Element("node", attrs)
    element.extend(children)
    return element


def tree(*children):
    root = ET.Element("hierarchy", {"rotation": "0"})
    root.append(node("", *children, role="FrameLayout"))
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def coupon(
    title="20 % på ägg", period="Giltig till 2026-12-27", description="Gäller ett köp"
):
    return node(
        "",
        node("", node(title), node(description), node(period), role="FrameLayout"),
        node("", node("Personlig kod"), node("PRIVAT-768283"), role="FrameLayout"),
        role="FrameLayout",
    )


def prio(*cards):
    return tree(
        node("Mitt Prio"),
        node("Testkund"),
        node("Antal köp i perioden"),
        node("Personliga rabatter"),
        *cards,
        node("Sparat med PRIO"),
    )


def home(*content):
    """Signed-in store header and navigation observed on Android 15."""
    return tree(
        node(
            "",
            node(
                "",
                node("Hej Exempel"),
                node("Testbutiken"),
                node("Öppet idag"),
                node("Butiksinformation"),
                *content,
                role="ViewGroup",
            ),
            role="ScrollView",
        ),
        node("Startsida"),
        node("Erbjudanden"),
        node("Inköpslistor"),
        node("Butiker"),
        node("Mina sidor"),
    )


def overview(*extra, message="Här kan du skapa inköpslistor i testbutiken."):
    """Only the create-list prompt occupies the visible Play overview."""
    return tree(
        node("Inköpslistor"),
        node(
            "",
            node(
                "",
                node("", node(message), node("", role="ViewGroup"), role="ViewGroup"),
                *extra,
                role="ViewGroup",
            ),
            role="ScrollView",
        ),
        node(
            "",
            node("Skapa inköpslista"),
            role="ViewGroup",
            clickable="true",
            **{"content-desc": "Skapa inköpslista"},
        ),
        node("Startsida"),
        node("Erbjudanden"),
        node("Inköpslistor"),
        node("Butiker"),
        node("Mina sidor"),
    )


def product(name):
    return node(
        "", node(name), node("1"), node("st"), role="FrameLayout", clickable="true"
    )


def play_product(name, subtitle=""):
    """Recreate the relevant Play 7.6.35 labels with synthetic data only."""
    amount = node(
        "",
        node("1"),
        node("st"),
        node("", role="ImageView"),
        role="ViewGroup",
        clickable="true",
        **{"content-desc": "1, st"},
    )
    return node(
        "",
        node("", role="ImageView"),
        node(name),
        node(subtitle),
        amount,
        node("", role="ImageView"),
        role="ViewGroup",
        clickable="true",
        **{"content-desc": name},
    )


def item(name, checked, quantity="1", unit="st"):
    return {"name": name, "quantity": quantity, "unit": unit, "checked": checked}


def shopping(*rows, name="Helgen"):
    return tree(
        node(name),
        node("", *rows, role="ScrollView", scrollable="true"),
        node("Lägg till produkt", role="Button"),
    )


class VisibleAppTests(unittest.TestCase):
    def read(self, raw):
        return reader.read_view(raw, TODAY)

    def test_scoped_offers_only(self):
        raw = prio(
            coupon("Gammalt", "Giltig till 2026-12-26"),
            coupon("Förbrukat", "Använd 2026-12-20"),
            coupon(),
        )
        self.assertEqual(
            self.read(raw),
            {
                "state": "offers",
                "offers": [
                    {
                        "title": "20 % på ägg",
                        "description": "Gäller ett köp",
                        "expires": "2026-12-27",
                    }
                ],
            },
        )
        self.assertNotIn("PRIVAT", repr(self.read(raw)))

    def test_welcome_section_excludes_public_prices_and_unused_footer_data(self):
        source = tree(
            node("Personliga rabatter"),
            coupon("Personligt kaffe"),
            node("Veckans bästa"),
            coupon("Vanligt medlemspris"),
        )
        self.assertEqual(
            [c["title"] for c in self.read(source)["offers"]], ["Personligt kaffe"]
        )
        with self.assertRaises(reader.Unavailable):
            self.read(
                tree(node("Personliga rabatter"), node("Veckans bästa"), coupon())
            )

    def test_signed_in_store_and_weekly_heading_only_describe_the_visible_gap(self):
        source = home(node("Veckans bästa"), node("Allmänt medlemspris"))
        self.assertEqual(self.read(source), {"state": "no_visible_offers"})
        for invalid in (
            source.replace(b"Hej Exempel", b"Logga in eller bli medlem"),
            source.replace(b"Mina sidor", b"Another tab"),
            home(node("Personliga rabatter"), node("Veckans bästa")),
            home(node("Personlig kod"), node("Veckans bästa")),
            home(node("Giltig till 2026-12-29"), node("Veckans bästa")),
            home(node("Något gick fel"), node("Veckans bästa")),
            home(node("Laddar"), node("Veckans bästa")),
            home(node("Sommartips")),
        ):
            with self.assertRaises(reader.Unavailable):
                self.read(invalid)

    def test_home_coupon_can_precede_or_replace_weekly_heading(self):
        self.assertEqual(
            self.read(home(node("Personliga rabatter"), coupon())),
            self.read(prio(coupon())),
        )

    def test_create_prompt_on_overview_sends_no_list_text_or_account_count(self):
        source = overview()
        self.assertEqual(self.read(source), {"state": "list_overview"})
        for invalid in (
            source.replace(b"Mina sidor", b"Another tab"),
            source.replace("Inköpslistor".encode(), b"Other title", 1),
            source.replace("Skapa inköpslista".encode(), b"Other action"),
            source.replace(b'clickable="true"', b'clickable="false"'),
            source.replace(b'TextView"', b'EditText"', 1),
            overview(message="Min egen inköpslista"),
            overview(node("Extra synlig lista")),
            overview(node("Logga in")),
            overview(node("Laddar")),
            overview(node("Personliga rabatter")),
            overview(node("", role="ScrollView")),
        ):
            with (
                self.subTest(invalid=invalid[:24]),
                self.assertRaises(reader.Unavailable),
            ):
                self.read(invalid)

    def test_home_card_with_image_and_separate_footer_at_expiry(self):
        # Model the information column and image above the code footer.
        # This is generated test data, not a capture of an active card.
        card = coupon("15 % på gröt", description="Högst ett köp")
        card[0] = node("", card[0], node("", role="ImageView"), role="ViewGroup")
        source = home(
            node("Personliga rabatter"),
            node(
                "",
                coupon("Redan använd", period="Använd 2026-12-26"),
                card,
                role="ViewGroup",
            ),
            node("Veckans bästa"),
            coupon("Veckopris", period="Giltig till 2027-01-03"),
        )
        self.assertEqual(
            self.read(source),
            {
                "state": "offers",
                "offers": [
                    {
                        "title": "15 % på gröt",
                        "description": "Högst ett köp",
                        "expires": "2026-12-27",
                    }
                ],
            },
        )
        with self.assertRaises(reader.Unavailable):
            reader.read_view(source, date(2026, 12, 28))

    def test_do_not_export_unknown_code_or_forged_card_structure(self):
        for bad in (
            coupon(description="Inlösen via koden 9999"),
            coupon(title="Verifieringskod ABC"),
            coupon(description="3 4 5 6 7"),
            coupon(description="VoucherNbr"),
        ):
            with self.assertRaises(reader.Unavailable):
                self.read(prio(bad))
        forged = coupon()
        forged[0][0].tag = "foreign"
        with self.assertRaises(reader.Unavailable):
            self.read(prio(forged))

    def test_require_the_cards_own_footer_and_status(self):
        wrapper = node(
            "",
            node("", node("Annan rubrik"), node("Giltig till 2026-12-29")),
            coupon(),
        )
        self.assertEqual(self.read(prio(wrapper)), self.read(prio(coupon())))
        extra = coupon()
        extra.insert(1, node("Använd 2026-12-26"))
        with self.assertRaises(reader.Unavailable):
            self.read(prio(extra))
        with self.assertRaises(reader.Unavailable):
            self.read(prio(coupon(description="Använd 2026-12-25")))
        invalid = coupon()
        invalid[1].append(node("Extra kodfält"))
        with self.assertRaises(reader.Unavailable):
            self.read(prio(invalid))

    def test_merged_accessibility_fields_and_duplicate_appearance(self):
        row = node(
            "",
            role="Button",
            clickable="true",
            **{"content-desc": "Ägg, Inomhus, 1, st"},
        )
        self.assertEqual(
            self.read(shopping(node("Övrigt"), row))["items"],
            [item("Ägg, Inomhus", False)],
        )
        with self.assertRaises(reader.Unavailable):
            self.read(
                shopping(
                    node("Övrigt"),
                    product("Te"),
                    node("Handlat"),
                    product("Ägg"),
                    node("Frukt"),
                    product("Äpple"),
                )
            )

    def test_no_proven_offer_means_unknown(self):
        for raw in [
            prio(),
            prio(coupon(period="Giltig till 2026-11-31")),
            prio(coupon(period="Använd 2026-12-27")),
            prio(coupon(period="Giltig till 2026-12-26")),
            prio(coupon(period="2026-12-29")),
            prio(coupon(title="Personlig kod 12345")),
            prio(coupon(description="https://example.test/privat")),
            prio(coupon(description="Min kod: ABCDEF")),
            prio(coupon(title="0123456789")),
            prio(coupon(title="X\u202eY")),
            prio(coupon(), node("Logga in")),
            prio(coupon(), node("", password="true")),
            tree(node("PRIO-priser"), coupon()),
            tree(
                node("Mitt Prio"),
                node("Personliga rabatter"),
                node("Giltig till 2026-12-29"),
            ),
            prio(coupon()).replace(APP.encode(), b"other.application"),
            prio(coupon()).replace(
                b'package="se.radx.citygross"', b'package="untrusted"', 1
            ),
            prio(coupon()).replace(b"<hierarchy", b"<!DOCTYPE test><hierarchy"),
            b"<hierarchy/>",
            b"",
            b"<hierarchy>" + b"x" * 1_200_000,
        ]:
            with self.subTest(length=len(raw)), self.assertRaises(reader.Unavailable):
                self.read(raw)

    def test_actual_visible_rows_preserve_duplicates_and_checked_section(self):
        source = shopping(
            node("Skafferi"),
            product("Havregryn"),
            product("Havregryn"),
            node("Handlat"),
            product("Banan"),
        )
        self.assertEqual(
            self.read(source),
            {
                "state": "list",
                "title": "Helgen",
                "items": [
                    item("Havregryn", False),
                    item("Havregryn", False),
                    item("Banan", True),
                ],
            },
        )

    def test_no_header_no_claim_of_open_state(self):
        result = self.read(shopping(product("Ägg")))
        self.assertEqual(result["items"], [item("Ägg", None)])

    def test_play_viewgroup_labels_do_not_duplicate_rendered_text(self):
        title = node(
            "",
            node("Provet"),
            role="ViewGroup",
            clickable="true",
            **{"content-desc": "Provet"},
        )
        scroll = node(
            "",
            node(
                "",
                node("Övrigt"),
                play_product("Testpäron"),
                node("Handlat"),
                play_product("Testäpple"),
                role="ViewGroup",
            ),
            role="ScrollView",
        )
        add = node(
            "",
            node("Lägg till produkt"),
            role="ViewGroup",
            clickable="true",
            **{"content-desc": "Lägg till produkt"},
        )
        result = self.read(tree(title, scroll, add, node("Inköpslistor")))
        self.assertEqual(
            result,
            {
                "state": "list",
                "title": "Provet",
                "items": [item("Testpäron", False), item("Testäpple", True)],
            },
        )
        # Two real headings must still fail, even if they have the same title.
        with self.assertRaises(reader.Unavailable):
            self.read(tree(title, node("Provet"), scroll, add))
        product_with_details = play_product("Mjölk", "Laktosfri")
        self.assertEqual(
            self.read(shopping(node("Övrigt"), product_with_details))["items"],
            [item("Mjölk, Laktosfri", False)],
        )

    def test_merged_and_split_rows_keep_qualifiers_amounts_and_unknown_status(self):
        rows = shopping(
            node("Visar ett urval"),
            node("Mjölk, laktosfri, 1, st", clickable="true"),
            node("Mejeri"),
            node(
                "",
                node("Mjölk"),
                node("3 %, lokal"),
                node("1.5"),
                node("liter"),
                role="Button",
                clickable="true",
            ),
            node("Handlat"),
            node("Kaffe, 3, msk", clickable="true"),
        )
        self.assertEqual(
            self.read(rows)["items"],
            [
                item("Mjölk, laktosfri", None),
                item("Mjölk, 3 %, lokal", False, "1,5", "liter"),
                item("Kaffe", True, "3", "msk"),
            ],
        )
        for label in ("Ägg, okänd, 1, www.test.se", "Te, privat@exempel.se, 1, st"):
            with self.assertRaises(reader.Unavailable):
                self.read(shopping(node(label, clickable="true")))

    def test_unknown_screen_and_private_label_fail_closed(self):
        for raw in [
            shopping(),
            shopping(node("Frukt")),
            shopping(product("Personlig kod")),
            shopping(product("https://example.com")),
            shopping(product("Banan"), name="Användare@example.com"),
            shopping(product("Ägg"), node("", role="EditText")),
            shopping(product("Ägg"), node("Personliga rabatter")),
            shopping(*[product("Ägg") for _ in range(201)]),
            tree(node("Inköpslistor"), product("Banan")),
            shopping(product("Ägg")).replace(b"se.radx.citygross", b"com.example"),
        ]:
            with self.subTest(length=len(raw)), self.assertRaises(reader.Unavailable):
                self.read(raw)

    def test_android_shell_success_suffix_and_unsupported_ui(self):
        for suffix in (
            b"\nUI hierarchy dumped to: /dev/tty\n",
            b"UI hierchary dumped to: /dev/tty\n",  # Android 15, SDK Play image
        ):
            self.assertEqual(self.read(prio(coupon()) + suffix)["state"], "offers")
        for raw in [
            prio(coupon()) + b"UNEXPECTED",
            prio(coupon()).replace(b"Testkund", b"Logga in"),
        ]:
            with self.assertRaises(reader.Unavailable):
                self.read(raw)


class DesktopScopeTests(unittest.TestCase):
    @staticmethod
    def _coupon_replies():
        return [
            b"emulator-5530 device",
            b"CG_Trial\nOK",
            b"1",
            b"package:se.radx.citygross installer=com.android.vending",
            b"foreground",
            prio(coupon("Te"), coupon("Kaffe", "Giltig till 2026-12-28")),
            b"foreground",
        ]

    def test_expiry_follows_stockholm_midnight_not_the_desktop_calendar(self):
        for desktop, stockholm, expected in (
            (date(2026, 12, 28), b"2026-12-27\r\n", ["Te", "Kaffe"]),
            (date(2026, 12, 27), b"2026-12-28\n", ["Kaffe"]),
        ):
            run = Mock(side_effect=[*self._coupon_replies(), stockholm])
            with (
                self.subTest(desktop=desktop),
                patch.object(reader, "date", wraps=date) as local,
            ):
                local.today.return_value = desktop
                result = reader.capture(run, "CG_Trial")
                self.assertEqual([o["title"] for o in result["offers"]], expected)
                run.assert_called_with(
                    "-s", "emulator-5530", "shell", "TZ=Europe/Stockholm date +%F"
                )

    def test_invalid_emulator_date_never_falls_back_to_the_desktop(self):
        for reply in (
            b"",
            b"2026-12-32",
            b"20261227",
            b"2026-W52-7",
            b"2026-12-27\nExtra",
            b"2026-12-2\xff",
        ):
            run = Mock(side_effect=[*self._coupon_replies(), reply])
            with self.subTest(reply=reply):
                with self.assertRaises(reader.Unavailable) as exc:
                    reader.capture(run, "CG_Trial")
                self.assertEqual(str(exc.exception), "")

    def test_timeout_or_revocation_before_date_read_discards_the_capture(self):
        replies = self._coupon_replies()
        for revoked in (False, True):
            clock = [0] * (1 + len(replies)) + [10 if revoked else 12]
            active = Mock(side_effect=[True] * len(replies) + [False])
            with (
                self.subTest(revoked=revoked),
                patch.object(reader, "monotonic", side_effect=clock),
                patch.object(
                    reader.subprocess,
                    "run",
                    side_effect=[Mock(stdout=r) for r in replies],
                ) as run,
                self.assertRaises(reader.Unavailable),
            ):
                reader.read_emulator(Path("adb"), "CG_Trial", active)
            self.assertEqual(run.call_count, len(replies))

    def test_confirm_foreground_before_and_after_each_read(self):
        requests = []
        focused = [b"foreground", b"foreground"]

        def run(*args):
            requests.append(args)
            if args[0] == "devices":
                return b"emulator-5530 device\nphysical device"
            self.assertEqual(args[:2], ("-s", "emulator-5530"))
            if args[2:] == ("emu", "avd", "name"):
                return b"CG_Trial\r\r\nOK\r\r\n"
            if "getprop" in args:
                return b"1"
            if "packages" in args:
                return b"package:se.radx.citygross  installer=com.android.vending"
            if args[2:] == ("shell", reader.FOCUS):
                return focused.pop(0)
            if args[2:] == ("shell", "TZ=Europe/Stockholm date +%F"):
                return b"2026-12-27"
            self.assertEqual(args[2:], ("exec-out", "uiautomator", "dump", "/dev/tty"))
            return (
                shopping(node("Frukt"), product("Apelsin"))
                + b"UI hierchary dumped to: /dev/tty\n"
            )

        self.assertEqual(
            reader.capture(run, "CG_Trial")["items"],
            [item("Apelsin", False)],
        )
        self.assertEqual(len(requests), 8)
        focused.extend([b"foreground", b""])
        with self.assertRaises(reader.Unavailable):
            reader.capture(run, "CG_Trial")
        self.assertFalse(focused)
        self.assertEqual(requests[-1][2:], ("shell", reader.FOCUS))

    def test_emulator_only_even_when_other_devices_exist(self):
        for devices in [
            b"List of devices attached\nphysical device model:guest",
            b"emulator-5500 offline",
            b"emulator-5500 device\nemulator-5512 device",
            b"emulator-5500 device\nemulator-5580 unauthorized",
            b"emulator-12345abcd device",
        ]:
            with self.subTest(devices=devices), self.assertRaises(reader.Unavailable):
                reader.only_emulator(devices)
        self.assertEqual(
            reader.only_emulator(
                b"List of devices attached\nphysical device\nemulator-5500 device transport_id:5\n"
            ),
            "emulator-5500",
        )

    def test_timeout_and_revocation_stop_before_foreground_capture(self):
        # Five preparatory checks succeed. The sixth call would read the screen.
        replies = [
            b"emulator-5530 device",
            b"CG_Trial\nOK",
            b"1",
            b"package:se.radx.citygross installer=com.android.vending",
            b"foreground",
        ]
        for revoked in (False, True):
            clock = [0, 0, 1, 2, 4, 5, 6 if revoked else 12.1]
            active = Mock(side_effect=[True] * 5 + [False])
            with (
                patch.object(reader, "monotonic", side_effect=clock),
                patch.object(
                    reader.subprocess,
                    "run",
                    side_effect=[Mock(stdout=r) for r in replies],
                ) as run,
                self.assertRaises(reader.Unavailable),
            ):
                reader.read_emulator(Path("adb"), "CG_Trial", active)
            self.assertEqual(run.call_count, 5)
            self.assertEqual(run.call_args.kwargs["timeout"], 7)
            self.assertFalse(
                any("uiautomator" in call.args[0] for call in run.call_args_list)
            )

    def test_wrong_device_or_foreground_never_reads_ui(self):
        for denied in ("name", "qemu", "installer", "focus"):
            calls = []

            def run(*args, denied=denied, calls=calls):
                calls.append(args)
                if args[0] == "devices":
                    return b"emulator-5530 device"
                self.assertEqual(args[:2], ("-s", "emulator-5530"))
                if args[2:] == ("emu", "avd", "name"):
                    return b"other\nOK" if denied == "name" else b"CG_Trial\nOK"
                if "getprop" in args:
                    return b"0" if denied == "qemu" else b"1"
                if "packages" in args:
                    return (
                        b"unknown"
                        if denied == "installer"
                        else b"package:se.radx.citygross installer=com.android.vending"
                    )
                if "uiautomator" in args:
                    self.fail("Read a non-authorized view")
                return b""

            with self.subTest(denied=denied), self.assertRaises(reader.Unavailable):
                reader.capture(run, "CG_Trial")
            self.assertTrue(calls)


class ReaderStartupTests(unittest.TestCase):
    """Run the CLI with generated adb replies and a simulated paired browser."""

    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.adb = Path(directory) / "adb"
        self.adb.touch()
        self.origin = "https://ha.example.org:8123"
        self.argv = ["reader", "--ha-origin", self.origin, "--adb", str(self.adb)]
        self.enterContext(patch.object(sys, "argv", self.argv))
        self.terminal = self.enterContext(patch.object(sys, "stdout", io.StringIO()))
        self.terminal.isatty = lambda: True
        self.errors = self.enterContext(patch.object(sys, "stderr", io.StringIO()))
        self.stdin = self.enterContext(patch.object(sys, "stdin", io.StringIO("ja\n")))
        self.stdin.isatty = lambda: True
        self.bridge = self.enterContext(patch.object(reader, "create_bridge"))
        self.run = self.enterContext(patch.object(reader.subprocess, "run"))
        self.probe = [
            b"physical device transport_id:2\nemulator-5530 device transport_id:5",
            b"CG_Trial\r\r\nOK\r\r\n",
            b"1",
            b"package:se.radx.citygross installer=com.android.vending",
        ]
        self.replies = self.probe * 2
        self.run.side_effect = self.fake_adb

    def fake_adb(self, args, **kwargs):
        self.assertEqual(args[:5], [str(self.adb), "-H", "127.0.0.1", "-P", "5037"])
        self.assertFalse(kwargs.get("shell"))
        if args[5:] != ["devices", "-l"] and args[5] != "-t":
            self.assertEqual(args[5:7], ["-s", "emulator-5530"])
        if args[5] == "-t":
            self.assertEqual(args[6], "5")
        return Mock(stdout=self.replies.pop(0))

    def test_confirm_single_play_emulator_before_pairing_and_read_only_on_request(self):
        def bind(origin, read):
            self.assertEqual(origin, self.origin)
            self.assertEqual(self.stdin.tell(), 3)
            self.assertIn("CG_Trial", self.terminal.getvalue())
            self.assertIn(self.origin, self.terminal.getvalue())
            self.assertNotIn("emulator-5530", self.terminal.getvalue())
            self.assertNotIn("Kopplingskod", self.terminal.getvalue())
            self.assertFalse(self.replies)
            return self.bridge.return_value

        self.bridge.side_effect = bind
        self.assertEqual(reader.main(), 0)
        self.assertEqual(
            [call.args[0][5:] for call in self.run.call_args_list],
            [
                ["devices", "-l"],
                ["-s", "emulator-5530", "emu", "avd", "name"],
                ["-s", "emulator-5530", "shell", "getprop", "ro.kernel.qemu"],
                ["-s", "emulator-5530", "shell", "pm", "list", "packages", "-i", APP],
            ]
            * 2,
        )
        self.replies = [
            *self.probe,
            *DesktopScopeTests._coupon_replies()[4:],
            b"2026-12-27",
            self.probe[0],
        ]
        read = self.bridge.call_args.args[1]
        self.assertEqual(read()["state"], "offers")
        self.assertFalse(self.replies)
        # A new emulator can reuse the same serial while adb is reading.
        # Use the verified connection for both focus checks, the dump and date.
        self.assertEqual(
            [call.args[0][5:7] for call in self.run.call_args_list[-5:-1]],
            [["-t", "5"]] * 4,
        )

    def test_a_reused_emulator_port_cannot_receive_a_screen_request(self):
        self.assertEqual(reader.main(), 0)
        self.replies = [*self.probe, b"foreground"]

        def disconnected(args, **kwargs):
            if "uiautomator" in args:
                # The confirmed transport closed just after the focus check.
                self.assertEqual(args[5:7], ["-t", "5"])
                raise reader.subprocess.CalledProcessError(1, args)
            return self.fake_adb(args, **kwargs)

        self.run.side_effect = disconnected
        with self.assertRaises(reader.subprocess.CalledProcessError):
            self.bridge.call_args.args[1]()
        self.assertFalse(self.replies)
        self.assertEqual(
            sum("uiautomator" in c.args[0] for c in self.run.call_args_list), 1
        )

    def test_confirmed_emulator_cannot_be_substituted_during_prompt_or_after_pairing(
        self,
    ):
        changed = (
            [b"emulator-5532 device transport_id:5"],
            [b"emulator-5530 device transport_id:6"],
            [b"emulator-5530 device"],
            [self.probe[0], b"CG_Other\nOK"],
        )
        for reply in changed:
            with self.subTest(during="confirmation", reply=reply):
                self.stdin.seek(0)
                self.replies = [*self.probe, *reply]
                with self.assertRaises(SystemExit):
                    reader.main()
                self.bridge.assert_not_called()
        self.stdin.seek(0)
        self.replies = self.probe * 2
        self.assertEqual(reader.main(), 0)
        for reply in changed:
            with self.subTest(during="read", reply=reply):
                self.replies = reply.copy()
                with self.assertRaises(reader.Unavailable):
                    self.bridge.call_args.args[1]()

    def test_disconnect_during_capture_discards_the_result(self):
        self.assertEqual(reader.main(), 0)
        self.replies = [
            *self.probe,
            *DesktopScopeTests._coupon_replies()[4:],
            b"2026-12-27",
            b"emulator-5530 device transport_id:6",
        ]
        with self.assertRaises(reader.Unavailable):
            self.bridge.call_args.args[1]()

    def test_explicit_name_preserves_manual_start_and_checks_it_on_read(self):
        self.argv.extend(["--avd", "CG_Trial"])
        self.assertEqual(reader.main(), 0)
        self.run.assert_not_called()
        self.assertEqual(self.stdin.tell(), 0)
        self.replies = [self.probe[0], b"CG_Other\nOK"]
        with self.assertRaises(reader.Unavailable):
            self.bridge.call_args.args[1]()

    def test_reject_untrusted_origin_or_redirected_terminal_before_discovery(self):
        for origin, stdin, stdout in (
            ("https://ha.example.org/account", True, True),
            ("http://ha.example.org", True, True),
            (self.origin, False, True),
            (self.origin, True, False),
        ):
            self.argv[2] = origin
            with (
                self.subTest(origin=origin, stdin=stdin, stdout=stdout),
                patch.object(self.stdin, "isatty", return_value=stdin),
                patch.object(self.terminal, "isatty", return_value=stdout),
                self.assertRaises(SystemExit),
            ):
                reader.main()
        self.run.assert_not_called()
        self.bridge.assert_not_called()

    def test_only_an_explicit_ja_can_open_a_bridge(self):
        for answer in ("", "nej\n", "j\n", "ja tack\n", "\n"):
            self.replies = self.probe.copy()
            self.stdin.seek(0)
            self.stdin.truncate()
            self.stdin.write(answer)
            self.stdin.seek(0)
            with self.subTest(answer=answer):
                self.assertEqual(reader.main(), 1)
                self.bridge.assert_not_called()
                self.assertNotIn("Kopplingskod", self.terminal.getvalue())

    def test_ambiguous_or_ineligible_target_never_reaches_the_prompt(self):
        for responses in (
            [b"physical device transport_id:2"],
            [b"emulator-5530 offline"],
            [self.probe[0] + b"\nemulator-5540 offline"],
            [self.probe[0] + b"\n  emulator-5540 device"],
            [self.probe[0] + b" transport_id:6"],
            [b"physical device transport_id:5\nemulator-5530 device transport_id:5"],
            [self.probe[0] + b"a"],
            [self.probe[0], b"CG_Trial \nOK"],
            [self.probe[0], b"CG_\x1b[0m\nOK"],
            [self.probe[0], b"CG_Trial\nOK\nExtra"],
            [self.probe[0], b"CG_\xff\nOK"],
            [*self.probe[:2], b"0"],
            [*self.probe[:3], b"package:se.radx.citygross installer=unknown"],
        ):
            self.replies = responses.copy()
            with self.subTest(responses=responses):
                with self.assertRaises(SystemExit):
                    reader.main()
                self.assertEqual(self.terminal.getvalue(), "")
                self.assertNotIn("emulator-5530", self.errors.getvalue())
                self.assertNotIn("CG_", self.errors.getvalue())
                self.bridge.assert_not_called()

    def test_automatic_selection_requires_its_own_valid_transport_id(self):
        for suffix in (
            b"",
            b" transport_id:0",
            b" transport_id:01",
            b" transport_id:18446744073709551616",
        ):
            self.replies = [
                b"other device transport_id:5\nemulator-5530 device" + suffix
            ]
            with self.subTest(suffix=suffix), self.assertRaises(SystemExit):
                reader.main()
            self.assertEqual(self.terminal.getvalue(), "")
            self.assertEqual(self.stdin.tell(), 0)
            self.bridge.assert_not_called()
        self.assertIn("--avd", self.errors.getvalue())

    def test_manual_name_still_works_on_older_adb_without_transport_id(self):
        self.argv.extend(["--avd", "CG_Trial"])
        self.assertEqual(reader.main(), 0)
        self.replies = [
            *DesktopScopeTests._coupon_replies(),
            b"2026-12-27",
        ]
        self.assertEqual(self.bridge.call_args.args[1]()["state"], "offers")
        self.assertFalse(self.replies)

    def test_discovery_errors_do_not_expose_command_or_device_details(self):
        for error in (
            OSError("private"),
            reader.subprocess.TimeoutExpired("private", 1),
            reader.subprocess.CalledProcessError(1, "private"),
        ):
            self.run.side_effect = error
            with self.subTest(error=type(error)), self.assertRaises(SystemExit):
                reader.main()
            self.bridge.assert_not_called()
            self.assertNotIn("private", self.errors.getvalue())
            self.assertEqual(self.terminal.getvalue(), "")
