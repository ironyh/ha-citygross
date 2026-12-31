"""Offline tests for local shopping list suggestions, independent of HA."""

import unittest
from pathlib import Path
from runpy import run_path

match_items = run_path(
    str(Path(__file__).parents[1] / "custom_components/citygross/matching.py")
)["match_items"]


class MatchingTests(unittest.TestCase):
    def test_compare_two_packages_of_the_same_product_not_a_cheaper_other_size(self):
        dough = {
            "id": "100_ST:bundle",
            "name": "Pizzadeg med surdeg",
            "subtitle": "350 g",
            "member": False,
            "pricing": {"quantity": 2, "unit": "st", "total": 34},
        }
        member = {
            **dough,
            "id": "100_ST:member",
            "member": True,
            "pricing": {"quantity": 1, "unit": "st", "total": 14.95},
        }
        small = {**member, "id": "101_ST:other", "subtitle": "300 g"}
        catalog = [small, dough, member]
        two, one, unknown = match_items(
            ["2 st Pizzadeg 350 g", "1 st Pizzadeg 350 g", "Pizzadeg 350 g"], catalog
        )
        self.assertEqual(
            [o["id"] for o in two["offers"]],
            ["100_ST:member", "100_ST:bundle", "101_ST:other"],
        )
        self.assertEqual(
            [o.get("row_cost") for o in two["offers"]],
            [
                {
                    "total": 29.90,
                    "deposit": 0,
                    "regular": 0,
                    "best": True,
                    "public_total": 34,
                },
                {"total": 34, "deposit": 0, "regular": 0, "best": False},
                None,
            ],
        )
        self.assertTrue(two["offers"][0]["member"])
        self.assertFalse(one["offers"][0]["row_cost"]["best"])
        self.assertNotIn("public_total", one["offers"][0]["row_cost"])
        self.assertNotIn("row_cost", one["offers"][1])
        self.assertTrue(all("row_cost" not in o for o in unknown["offers"] + catalog))

    def test_member_comparison_requires_a_lower_price_for_that_product(self):
        tea = {
            "id": "a:public",
            "name": "Te",
            "member": False,
            "pricing": {"unit": "st", "quantity": 1, "total": 25},
        }
        member = {**tea, "id": "a:member", "member": True}
        other = {**tea, "id": "b:public"}
        for catalog in (
            [member, tea],
            [member, other],
            [member, {**member, "id": "a:other"}],
            [member, {**tea, "pricing": {**tea["pricing"], "total": 20}}],
        ):
            offers = match_items(["2 st te"], catalog)[0]["offers"]
            self.assertTrue(all("public_total" not in o["row_cost"] for o in offers))
        cheaper = {**member, "pricing": {**tea["pricing"], "total": 18}}
        options = [other, member, cheaper, tea]
        result = match_items(["2 st te"], options)[0]["offers"]
        self.assertEqual(
            [o["row_cost"].get("public_total") for o in result], [None, 50, None, None]
        )

    def test_exact_count_buys_whole_bundles_then_regular_units_and_pays_all_deposits(
        self,
    ):
        pricing = {
            "unit": "st",
            "quantity": 3,
            "total": 49.95,
            "ordinary": 18.85,
            "deposit": 3,
            "limit": 2,
        }
        cola = {"name": "Cola", "subtitle": "1,5 l", "pricing": pricing}
        one, three, four, eight = match_items(
            ["1 st Cola", "3 st Cola", "4 st Cola", "8 st Cola"], [cola]
        )
        self.assertNotIn("row_cost", one["offers"][0])
        self.assertEqual(
            [row["offers"][0]["row_cost"] for row in (three, four, eight)],
            [
                {"total": 58.95, "deposit": 9, "regular": 0, "best": False},
                {"total": 80.80, "deposit": 12, "regular": 1, "best": False},
                {"total": 161.60, "deposit": 24, "regular": 2, "best": False},
            ],
        )
        no_reference = {**cola, "pricing": {**pricing, "ordinary": None}}
        for item in ("4 st Cola", "9 st Cola"):
            offer = match_items([item], [no_reference])[0]["offers"][0]
            self.assertNotIn("row_cost", offer)

    def test_scale_by_actual_weight_round_in_ore_and_cap_the_weight_discount(self):
        pricing = {
            "unit": "kg",
            "quantity": 1,
            "total": 49.95,
            "ordinary": 79.90,
            "limit": 2,
        }
        meat = {"name": "Färs", "subtitle": "CA500g", "pricing": pricing}
        half, over, pieces, uncertain = match_items(
            ["500 g färs", "2,5 kg färs", "2 st färs", "ca 500g färs"], [meat]
        )
        self.assertEqual(
            half["offers"][0]["row_cost"],
            {"total": 24.98, "deposit": 0, "regular": 0, "best": False},
        )
        self.assertEqual(
            over["offers"][0]["row_cost"],
            {"total": 139.85, "deposit": 0, "regular": 0.5, "best": False},
        )
        for row in (pieces, uncertain):
            self.assertNotIn("row_cost", row["offers"][0])
        for changes in ({"deposit": 2}, {"ordinary": None}, {"quantity": 2}):
            unsafe = {**meat, "pricing": {**pricing, **changes}}
            offer = match_items(["2,5 kg färs"], [unsafe])[0]["offers"][0]
            self.assertNotIn("row_cost", offer)

    def test_keep_public_comparison_visible_with_a_five_offer_limit(self):
        tea = {
            "id": "a:public",
            "name": "Te",
            "member": False,
            "pricing": {"unit": "st", "quantity": 1, "total": 25},
        }
        unrelated = [
            {**tea, "id": f"{key}:public", "pricing": {**tea["pricing"], "total": 10}}
            for key in "bcde"
        ]
        member = {
            **tea,
            "id": "a:member",
            "member": True,
            "pricing": {**tea["pricing"], "total": 20},
        }
        row = match_items(["2 st te"], [tea, *unrelated, member])[0]
        self.assertEqual(
            [o["id"] for o in row["offers"]],
            ["a:member", "a:public", "b:public", "c:public", "d:public"],
        )
        self.assertEqual(
            [o["row_cost"]["best"] for o in row["offers"]],
            [True, False, False, False, False],
        )
        # With one place left, retain the cheaper offer. A single visible
        # price cannot substantiate the comparison label or a public total.
        last = match_items(["2 st te"], [*unrelated, tea, member])[0]["offers"][-1]
        self.assertEqual(last["id"], "a:member")
        self.assertEqual(last["row_cost"]["total"], 40)
        self.assertFalse(last["row_cost"]["best"])
        self.assertNotIn("public_total", last["row_cost"])

    def test_never_price_a_partial_quantity_from_ambiguous_numbers(self):
        catalog = [
            {
                "name": "Kaffe",
                "subtitle": "500g",
                "pricing": {"unit": unit, "quantity": 1, "total": 20},
            }
            for unit in ("st", "kg")
        ]
        for item in (
            "-2 st kaffe",
            "kaffe 2 500 st",
            "500g + 500 g kaffe",
            "2,5×500 g kaffe",
            "2 st kaffe 500g + 250g",
            "kaffe 0,001g",
            ",5 kg kaffe",
            ".5 kg kaffe",
            "kaffe ,5kg",
            "2 x .5 kg kaffe",
        ):
            with self.subTest(item=item):
                row = match_items([item], catalog)[0]
                self.assertTrue(row["offers"])
                self.assertTrue(all("row_cost" not in o for o in row["offers"]))

    def test_incomplete_decimal_in_pack_label_never_confirms_a_larger_pack(self):
        tea = {
            "name": "Te",
            "subtitle": ",5 kg",
            "pricing": {"unit": "st", "quantity": 1, "total": 70},
        }
        row = match_items(["2 st te 5 kg"], [tea])[0]["offers"][0]
        self.assertEqual(row["fit"]["pack"], "unknown")
        self.assertNotIn("row_cost", row)

    def test_imported_recipe_units_are_not_package_counts(self):
        for item, name in (
            ("1 påse Äpplen", "Äpplen"),
            ("1 msk Kanel", "Kanel"),
            ("2 tsk Kanel", "Kanel"),
            ("1,5 krm Kanel", "Kanel"),
            ("1 fp Kaffe", "Kaffe"),
        ):
            with self.subTest(item=item):
                offer = {"name": name, "pricing": {"unit": "st", "quantity": 1}}
                row = match_items([item], [offer])[0]
                self.assertEqual(len(row["offers"]), 1)
                expected = 1 if " fp " in item else None
                self.assertEqual(row["offers"][0]["fit"]["requested"], expected)

    def test_grouped_thousands_are_not_piece_counts_or_smaller_packs(self):
        coffee = {"name": "Kaffe", "pricing": {"unit": "st", "quantity": 2}}
        for space in (" ", "\u00a0", "\u202f"):
            with self.subTest(space=repr(space)):
                sizes = ["500 g", "1,5 kg", "2 500 g"]
                catalog = [{**coffee, "subtitle": size} for size in sizes]
                pieces, weight, kg = match_items(
                    [
                        f"2 st kaffe 1{space}500 g",
                        f"2{space}500 g kaffe",
                        "kaffe 2,5 kg",
                    ],
                    catalog,
                )
                self.assertEqual(pieces["offers"][0]["subtitle"], "1,5 kg")
                self.assertEqual(pieces["offers"][0]["fit"]["requested"], 2)
                self.assertEqual(pieces["offers"][-1]["fit"]["pack"], "different")
                for row in (weight, kg):
                    self.assertEqual(row["offers"][0]["subtitle"], "2 500 g")
                    self.assertIsNone(row["offers"][0]["fit"]["requested"])
                    self.assertEqual(row["offers"][0]["fit"]["pack"], "exact")

    def test_percentage_after_punctuation_keeps_the_requested_variant(self):
        catalog = [{"name": "Mjölk 0,5%"}, {"name": "Mjölk 3%"}, {"name": "Mjölk 5%"}]
        for index, name in enumerate(("Mjölk,0,5%", "Mjölk,3%", "Mjölk 5 %")):
            with self.subTest(name=name):
                self.assertEqual(
                    match_items([name], catalog)[0]["offers"], [catalog[index]]
                )

    def test_single_word_in_product_and_category_filters_incidental_flavours(self):
        butter = {
            "name": "Smör Normalsaltat",
            "subtitle": "500G",
            "category": "Smör & margarin",
        }
        unsalted = {**butter, "name": "Osaltat", "subtitle": "500G SVENSKT SMÖR"}
        chips = {"name": "Smör och salt", "subtitle": "275g chips", "category": "Chips"}
        unknown = {"name": "Smör", "subtitle": "500g"}
        category_only = {**butter, "name": "Margarin"}
        basic, specific = match_items(
            ["2 st Smo\u0308r 500 g", "smör chips"],
            [chips, unknown, category_only, unsalted, butter],
        )
        self.assertEqual(basic["offers"], [butter, unsalted, unknown])
        self.assertEqual(specific["offers"], [chips])

    def test_category_never_creates_a_match_or_displaces_a_better_size(self):
        small = {"name": "Kaffe", "subtitle": "250g", "category": "Kaffe & te"}
        large = {"name": "Kaffe", "subtitle": "500g", "category": "Ekologiskt"}
        rows = match_items(["kaffe 500g", "te"], [small, large])
        self.assertEqual(rows[0]["offers"], [large, small])
        self.assertEqual(rows[1]["offers"], [])
        chips = {"name": "Chips med smör", "category": "Chips"}
        sauce = {"name": "Sås med smör", "category": "Såser"}
        self.assertEqual(
            match_items(["smör"], [chips, sauce])[0]["offers"], [chips, sauce]
        )

    def test_existing_seasonal_match_in_the_same_category_survives(self):
        ordinary = {"name": "Prinskorv", "category": "Prinskorv"}
        seasonal = {**ordinary, "name": "Julprinskorv"}
        side = {"name": "Tallrik med prinskorv", "category": "Färdigrätter"}
        rows = match_items(["prinskorv"], [ordinary, seasonal, side])
        self.assertEqual(rows[0]["offers"], [ordinary, seasonal])
        # A seasonal alias alone cannot trigger category filtering.
        rows = match_items(["prinskorv"], [seasonal, side])
        self.assertCountEqual(rows[0]["offers"], [seasonal, side])

    def test_prefers_matching_pack_and_store_terms_without_changing_catalog(self):
        coffee = {
            "name": "Kaffe",
            "subtitle": "500 g",
            "pricing": {"quantity": 1, "unit": "st"},
        }
        bundle = {**coffee, "pricing": {"quantity": 3, "unit": "st"}}
        online = {**bundle, "subtitle": "250g", "online_only": True}
        catalog = [
            online,
            {**coffee, "subtitle": "250 g"},
            {**coffee, "subtitle": ""},
            bundle,
            {**coffee, "member": True},
            coffee,
        ]
        one, three = match_items(["1 st kaffe 500 g", "3 pkt kaffe 5 hg"], catalog)
        self.assertEqual(len(one["offers"]), 5)
        self.assertFalse(any(o.get("online_only") for o in one["offers"]))
        self.assertEqual(
            [o["fit"]["pack"] for o in one["offers"]],
            ["exact", "exact", "exact", "unknown", "different"],
        )
        self.assertEqual(
            one["offers"][0],
            {**coffee, "fit": {"pack": "exact", "quantity": "enough", "requested": 1}},
        )
        self.assertEqual(one["offers"][2]["fit"]["quantity"], "short")
        self.assertEqual(
            three["offers"][0]["fit"],
            {"pack": "exact", "quantity": "enough", "requested": 3},
        )
        self.assertTrue(all("fit" not in o for o in catalog))
        self.assertEqual(match_items(["kaffe"], [online])[0]["offers"], [])

    def test_swedish_units_are_sizes_not_counts(self):
        milk = {
            "name": "Mjölk 3 %",
            "subtitle": "1,5L",
            "pricing": {"unit": "st", "quantity": 2},
        }
        rows = match_items(
            [
                "2×1.5 liter mjölk 3%",
                "mjölk 150 cl 2 stycken",
                "2 mjölk 1500 ml",
                "15 dl mjölk",
                "mjölk 3,0%",
                "mjölk 1,5 kg",
                "mjölk 0,5%",
            ],
            [milk],
        )
        fits = [row["offers"][0]["fit"] for row in rows[:-1]]
        for fit in fits[:3]:
            self.assertEqual(
                fit, {"pack": "exact", "quantity": "enough", "requested": 2}
            )
        self.assertEqual(
            fits[3], {"pack": "exact", "quantity": "unknown", "requested": None}
        )
        self.assertEqual(fits[4]["pack"], "unknown")
        self.assertIsNone(fits[4]["requested"])
        self.assertEqual(fits[5]["pack"], "different")
        self.assertIsNone(fits[5]["requested"])
        self.assertFalse(rows[-1]["offers"])

    def test_kilogram_price_is_not_a_one_kilogram_minimum(self):
        meat = {
            "name": "Färs",
            "subtitle": "CA500G",
            "pricing": {"unit": "kg", "quantity": 1, "limit": 2},
        }
        rows = match_items(["5 hg färs", "1,5 kilo färs", "2 st färs"], [meat])
        self.assertEqual(
            [r["offers"][0]["fit"] for r in rows],
            [
                {"pack": "unknown", "quantity": "enough", "requested": 0.5},
                {"pack": "unknown", "quantity": "enough", "requested": 1.5},
                {"pack": "unknown", "quantity": "unknown", "requested": None},
            ],
        )

    def test_explicit_multipliers_and_trailing_piece_counts(self):
        coffee = {
            "name": "Kaffe",
            "subtitle": "500 g",
            "pricing": {"unit": "st", "quantity": 2},
        }
        rows = match_items(
            [
                "2 x 500 g kaffe",
                "2x500g kaffe",
                "kaffe 500 g 2 st",
                "2 st x 500g kaffe",
            ],
            [coffee],
        )
        for row in rows:
            with self.subTest(item=row["item"]):
                self.assertEqual(
                    row["offers"][0]["fit"],
                    {"pack": "exact", "quantity": "enough", "requested": 2},
                )

    def test_mixed_pack_does_not_imply_a_single_pack_or_total_weight(self):
        offers = [
            {
                "name": "Kaffe",
                "subtitle": "250g",
                "pricing": {"unit": unit, "quantity": 1},
            }
            for unit in ("st", "kg")
        ]
        rows = match_items(
            [
                "1 st kaffe 2x250 g",
                "1 kaffe 2x250g",
                "2 x 2 x 250 g kaffe",
                "2x250g + 250g kaffe",
                "0x250g kaffe",
                "ca 250g kaffe",
                "200–250g kaffe",
            ],
            offers,
        )
        unknown = {"pack": "unknown", "quantity": "unknown", "requested": None}
        for row in rows:
            with self.subTest(item=row["item"]):
                self.assertEqual([o["fit"] for o in row["offers"]], [unknown, unknown])

    def test_weight_limit_applies_to_kilograms_only(self):
        potatoes = {"name": "Potatis", "pricing": {"unit": "kg", "quantity": 1}}
        limited = {**potatoes, "pricing": {**potatoes["pricing"], "limit": 2}}
        one, more = match_items(["1 kg potatis", "2,5 kg potatis"], [limited, potatoes])
        self.assertEqual(one["offers"][0]["pricing"], limited["pricing"])
        self.assertEqual(one["offers"][0]["fit"]["requested"], 1)
        self.assertEqual(more["offers"][0]["pricing"], potatoes["pricing"])
        self.assertEqual(more["offers"][0]["fit"]["requested"], 2.5)

    def test_fewer_unmet_terms_when_products_are_equal(self):
        base = {"name": "Tvål", "pricing": {"unit": "st", "quantity": 2}}
        limited = {**base, "pricing": {**base["pricing"], "limit": 1}}
        three = {**base, "pricing": {"unit": "st", "quantity": 3}}
        four, unknown = match_items(["4 st tvål", "tvål"], [limited, three, base])
        self.assertEqual(four["offers"][0]["pricing"], base["pricing"])
        self.assertEqual(unknown["offers"][0]["fit"]["quantity"], "unknown")
        self.assertIsNone(unknown["offers"][0]["fit"]["requested"])

    def test_uncertain_or_multiple_sizes_do_not_prove_a_pack_match(self):
        stock = {"name": "Fond", "pricing": {"unit": "st", "quantity": 1}}
        rows = match_items(
            ["1 st fond 180 ml"],
            [
                {**stock, "subtitle": size}
                for size in (
                    "180ML/4L",
                    "ca 180 ml",
                    "2x180ml",
                    "2 st x 180ml",
                    "18 cl",
                )
            ],
        )
        self.assertEqual(
            [o["fit"]["pack"] for o in rows[0]["offers"]],
            ["exact", "unknown", "unknown", "unknown", "unknown"],
        )

    def test_pack_count_is_not_the_number_of_campaign_purchases(self):
        eggs = {"name": "Ägg", "pricing": {"unit": "st", "quantity": 2}}
        catalog = [{**eggs, "subtitle": size} for size in ("6-pack", "12PACK")]
        rows = match_items(
            ["1 förpackning ägg 12-pack", "12-pack ägg", "2–3 st ägg"], catalog
        )
        self.assertEqual(
            rows[0]["offers"][0]["fit"],
            {"pack": "exact", "quantity": "short", "requested": 1},
        )
        self.assertEqual(rows[1]["offers"][0]["subtitle"], "12PACK")
        self.assertIsNone(rows[1]["offers"][0]["fit"]["requested"])
        self.assertIsNone(rows[2]["offers"][0]["fit"]["requested"])

    def test_repeated_size_and_explicit_variant(self):
        coffee = {"name": "Kaffe 500 gram", "subtitle": "500g", "brand": "Ängen"}
        lactose_free = {"name": "Mjölk", "subtitle": "Laktosfri 1L"}
        rows = match_items(
            ["kaffe 0,5 kilo (Ängen)", "laktosfri mjölk 10 dl"],
            [
                {**coffee, "name": "Kaffe", "subtitle": ""},
                coffee,
                {"name": "Mjölk", "subtitle": "1L"},
                lactose_free,
            ],
        )
        self.assertEqual(rows[0]["offers"][0], coffee)
        self.assertEqual(rows[1]["offers"], [lactose_free])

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
