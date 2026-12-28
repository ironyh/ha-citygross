"""Offline tests for local shopping list suggestions, independent of HA."""

import unittest
from pathlib import Path
from runpy import run_path

match_items = run_path(
    str(Path(__file__).parents[1] / "custom_components/citygross/matching.py")
)["match_items"]


class MatchingTests(unittest.TestCase):
    def test_percentage_variants_are_not_purchase_quantities(self):
        low = {"name": "Mjölk 0,5%"}
        regular = {"name": "Mjölk", "subtitle": "3,0 % fett"}
        rows = match_items(
            ["2 l mjölk 3%", "Mjölk 0.5 %", "Mjölk", "3%"], [low, regular]
        )
        self.assertEqual(
            [r["offers"] for r in rows], [[regular], [low], [low, regular], []]
        )

    def test_swedish_list_and_quantities(self):
        cola = {"name": "Coca-Cola Zero", "subtitle": "1,5L LÄSK PET"}
        korv = {"name": "Julprinskorv Skinnfri", "brand": "Scan"}
        offers = [cola, korv, {"name": "Vitkål Sverige"}, {"name": "Coca-Cola"}]
        items = ["2 x 1,5 l Cola ZERO!", "600g prinskorv (Scan)", "vitkålsris"]
        self.assertEqual(
            match_items(items, offers),
            [
                {"item": items[0], "offers": [cola]},
                {"item": items[1], "offers": [korv]},
                {"item": items[2], "offers": []},
            ],
        )

    def test_swedish_letters_and_word_boundaries(self):
        eggs = {"name": "Ägg", "subtitle": "Frigående", "brand": None}
        offers = [eggs, {"name": "Äggvita"}, {"name": "Lök"}, {"name": "Jordnötssmör"}]
        result = match_items(
            ["15 st a\u0308gg", "salladslök", "smör", "ägg eko"], offers
        )
        self.assertEqual([r["offers"] for r in result], [[eggs], [], [], []])

    def test_matches_details_and_preserves_input_order_and_duplicates(self):
        product = {"name": "Skånerost", "brand": "Zoégas", "subtitle": "Mörkrost"}
        items = ["Zoégas mörkrost", "3 st", "", "Zoégas mörkrost", "!!"]
        result = match_items(items, [product])
        self.assertEqual([r["item"] for r in result], items)
        self.assertEqual(
            [r["offers"] for r in result], [[product], [], [], [product], []]
        )
        self.assertEqual(match_items([], [product]), [])
        self.assertEqual(match_items(["kaffe"], []), [{"item": "kaffe", "offers": []}])

    def test_prefers_exact_names_and_limits_results(self):
        exact = {"name": "Kaffe", "price": "30 kr"}
        alternatives = [{"name": f"Kaffe sort {i}"} for i in range(6)]
        offers = [{"name": "A", "subtitle": "Kaffe"}, *alternatives, exact]
        self.assertEqual(
            match_items(["kaffe"], offers)[0]["offers"],
            [exact, *alternatives[:4]],
        )
