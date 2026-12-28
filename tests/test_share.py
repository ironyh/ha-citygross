"""Offline tests using synthetic City Gross share text."""

import unittest
from pathlib import Path
from runpy import run_path

share = run_path(
    str(Path(__file__).parents[1] / "custom_components/citygross/share.py")
)
parse_share = share["parse_share"]
SharedItem = share["SharedItem"]
InvalidShare = share["InvalidShare"]
ROW = "⬜ 1 st , Tvål (A2)"


class ShareTests(unittest.TestCase):
    def test_android_catalog_and_free_text_share(self):
        # Android 7.6.35, Play Store, disposable two-item list.
        text = "\n ⬜ 1 st , Havregryn (100132321_ST)\n ✅ 1 st , Banan (Banan)"
        self.assertEqual(
            parse_share(text),
            [
                SharedItem("1 st Havregryn", False, "100132321_ST"),
                SharedItem("1 st Banan", True, "Banan"),
            ],
        )
        self.assertEqual(
            parse_share("⬜ 1 st , Röda äpplen (Röda äpplen)"),
            [SharedItem("1 st Röda äpplen", False, "Röda äpplen")],
        )
        self.assertEqual(
            parse_share("⬜ 1 st , Te (grönt) (Te (grönt))")[0].summary,
            "1 st Te (grönt)",
        )

    def test_title_and_product_punctuation(self):
        text = (
            "\ufeffCity Gross lista\r\n ⬜ 1,5 kg Ängen, Äpple, grönt (0012)\r\n"
            " ✅ 1 st , Tvål (A2)\n ⬜ 2 st , Te (grönt) (A3)\n"
        )
        self.assertEqual(
            parse_share(text),
            [
                SharedItem("1,5 kg Äpple, grönt (Ängen)", False, "0012"),
                SharedItem("1 st Tvål", True, "A2"),
                SharedItem("2 st Te (grönt)", False, "A3"),
            ],
        )

    def test_optional_title_status_and_duplicates(self):
        first = "  ⬜\ufe0f 1.50 l Lilla Gården, Mjölk (003b)  "
        item = SharedItem("1.50 l Mjölk (Lilla Gården)", False, "003b")
        self.assertEqual(
            parse_share(f"\n{first}\n\n✅\ufe0f 1 st , Tvål (A2)\n{first}"),
            [item, SharedItem("1 st Tvål", True, "A2"), item],
        )

    def test_rejects_empty_or_non_text_input(self):
        for text in (None, b"secret", 42, "", "  \n", "\n City Gross lista \n"):
            with self.subTest(text=text), self.assertRaises(InvalidShare) as caught:
                parse_share(text)
            self.assertIsNone(caught.exception.line)

    def test_invalid_row_fails_entire_share_without_echoing_input(self):
        for bad in (
            "City Gross lista",
            "private",
            "☐ 1 st , private (ABC)",
            "⬜ ett st , private (A2)",
            "⬜ 1,2.3 st , private (A2)",
            "⬜ -1 st , private (A2)",
            "⬜ 1 , private (A2)",
            "⬜ 1 st,private, Tvål (A2)",
            "⬜ 1 st private (A2)",
            "⬜ 1 st private,   (A2)",
            "⬜ 1 st , private",
            "⬜ 1 st , private ()",
            "⬜ 1 st , private (A 2)",
            "⬜ 1 st , private (A__2)",
            "⬜ 1 st , private (_ST)",
            "⬜ 1 st , private (2_)",
            "⬜ 1 st , private (Röda äpplen)",
            "⬜ 1 st , example.org (example.org)",
            "✅ 1 st , smsto:12345 (smsto:12345)",
            "⬜ 1 st , geo:59.32,18.06 (geo:59.32,18.06)",
            "⬜ 1 st , MMSTO:12345 (MMSTO:12345)",
            "⬜ 1 st , mms:12345 (mms:12345)",
            "⬜ 1 st , app+test:private (app+test:private)",
            "⬜ 1 st , private (A2) trailing",
            "⬜ 1 st , private\x00 (A2)",
            "⬜ 1 st , private\u202e (A2)",
            "⬜ 1 st , private (A2)\x0b",
            "⬜ 1 st , Tvål (A2) ✅ 1 st , private (A3)",
            "⬜ 1 st , Tvål (A2) ⬜ 1 st , private (A3)",
            "⬜ 1 st , Klicka HTTPS://example.org/private (A2)",
            "⬜ 1 st www.example.org/private, Tvål (A2)",
            "⬜ 1 st , citygross.se/private (A2)",
            "⬜ 1 st , citygross://private (A2)",
            "⬜ 1 st , citygross:private (A2)",
        ):
            with self.subTest(bad=bad):
                with self.assertRaises(InvalidShare) as caught:
                    parse_share(f"\n{ROW}\r\n\n{bad}\n{ROW}")
                self.assertEqual(caught.exception.line, 4)
                self.assertNotIn("private", str(caught.exception))
                self.assertNotIn("Tvål", str(caught.exception))

    def test_rejects_invalid_unicode(self):
        with self.assertRaises(InvalidShare) as caught:
            parse_share("⬜ 1 st , private\ud800 (A2)")
        self.assertEqual(caught.exception.line, 1)
        self.assertNotIn("private", str(caught.exception))

    def test_maximum_number_of_rows(self):
        text = "City Gross lista\n" + (ROW + "\n") * 200
        self.assertEqual(len(parse_share(text)), 200)
        with self.assertRaises(InvalidShare) as caught:
            parse_share(text + ROW)
        self.assertEqual(caught.exception.line, 202)

    def test_summary_length_includes_quantity_and_brand(self):
        size = 255 - len("1 st  (ABC)")
        text = f"⬜ 1 st ABC, {'å' * size} (1)"
        self.assertEqual(len(parse_share(text)[0].summary), 255)
        with self.assertRaises(InvalidShare) as caught:
            parse_share(text.replace("ABC", "ABCD"))
        self.assertEqual(caught.exception.line, 1)

    def test_utf8_size_limit_in_bytes(self):
        text = ROW.ljust(65536 - len(ROW.encode()) + len(ROW))
        self.assertEqual(len(parse_share(text)), 1)
        with self.assertRaises(InvalidShare) as caught:
            parse_share(text + " ")
        self.assertIsNone(caught.exception.line)
