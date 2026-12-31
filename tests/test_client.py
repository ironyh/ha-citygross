"""Offline tests for public store data and offer boundaries."""

import json
import unittest
from datetime import datetime
from unittest.mock import patch

from custom_components.citygross import client
from custom_components.citygross.matching import match_items


class Reply:
    content_type = "application/json"

    def __init__(self, value, status=200):
        self.value = value
        self.status = status
        self.content = self

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    async def iter_chunked(self, size):
        yield json.dumps(self.value).encode()


class Session:
    def __init__(self, *replies):
        self.replies = iter(replies)
        self.requests = []

    def get(self, url, **kwargs):
        self.requests.append((url, kwargs))
        return next(self.replies)


def product():
    return {
        "id": "test_ST",
        "name": "Testdryck",
        "url": "/matvaror/dryck/testdryck",
        "images": [{"url": "test.jpg"}],
        "returnablePackageDepositInformation": {"salesPrice": 3},
        "productStoreDetails": {
            "id": "3208",
            "prices": {
                "currentPrice": {"price": 19.5},
                "promotions": [
                    {
                        "id": "promo",
                        "effectType": "ItemsTotal",
                        "membersOnly": False,
                        "from": "2026-12-21T00:00:00+01:00",
                        "to": "2026-12-27T23:59:00+01:00",
                        "value": 59,
                        "minQuantity": 5,
                        "maxAppliedPerReceipt": 2,
                        "priceDetails": {"unit": "PCE"},
                    }
                ],
            },
        },
    }


def page(*items, total=None, number=0):
    return Reply(
        {
            "items": list(items),
            "currentPage": number,
            "pageSize": client.PAGE_SIZE,
            "totalCount": len(items) if total is None else total,
        }
    )


class ClockTests(unittest.TestCase):
    def test_catalog_clock_reuses_stockholm_zone_after_import(self):
        # A cache miss in ZoneInfo can read from disk on the HA event loop.
        with patch.object(client, "ZoneInfo", side_effect=AssertionError):
            now = client._now()
            self.assertEqual(now.tzinfo.key, "Europe/Stockholm")
            data = {"date": now.date().isoformat(), "offers": [], "leaflet": None}
            client.current_catalog(data)
            self.assertIs(client.next_change(data).tzinfo, now.tzinfo)
            client.refresh_delay(data)


class ClientTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.enterContext(
            patch.object(
                client,
                "_now",
                return_value=datetime.fromisoformat("2026-12-23T12:00:00+01:00"),
            )
        )

    async def test_optional_product_category_is_only_text(self):
        catalog = [
            {**product(), "id": str(i), "category": value}
            for i, value in enumerate(
                ("  Smör & margarin ", None, {"name": "Chips"}, 7)
            )
        ]
        data = await client.fetch_offers(
            Session(page(*catalog, product()), Reply([])), "3208"
        )
        self.assertEqual(
            [o["category"] for o in data["offers"]],
            ["Smör & margarin", "", "", "", ""],
        )

    async def test_expiry_between_refreshes(self):
        item = product()
        deal = item["productStoreDetails"]["prices"]["promotions"][0]
        deal["to"] = "2026-12-23T12:05:00+01:00"
        data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
        self.assertEqual(len(client.current_catalog(data)["offers"]), 1)
        with patch.object(
            client,
            "_now",
            return_value=datetime.fromisoformat("2026-12-23T12:06:00+01:00"),
        ):
            self.assertIsNone(client.current_catalog(data))
        self.assertEqual(len(data["offers"]), 1)

    async def test_midnight_gap_is_not_an_empty_new_campaign(self):
        with patch.object(
            client,
            "_now",
            return_value=datetime.fromisoformat("2026-12-28T00:02:00+01:00"),
        ):
            with self.assertRaises(client.CampaignChange):
                await client.fetch_offers(Session(page(product())), "3208")
            empty = await client.fetch_offers(Session(page(), Reply([])), "3208")
            self.assertEqual(client.current_catalog(empty)["offers"], [])
            self.assertIsNone(client.current_catalog({**empty, "date": "2026-12-27"}))
            with self.assertRaises(client.CityGrossError) as failed:
                await client.fetch_offers(Session(Reply(None, 503)), "3208")
            self.assertNotIsInstance(failed.exception, client.CampaignChange)
        with patch.object(
            client,
            "_now",
            return_value=datetime.fromisoformat("2026-12-28T01:02:00+01:00"),
        ):
            with self.assertRaises(client.CityGrossError) as delayed:
                await client.fetch_offers(Session(page(product())), "3208")
            self.assertNotIsInstance(delayed.exception, client.CampaignChange)

    async def test_store_directory(self):
        session = Session(
            Reply(
                {
                    "sites": [
                        {"type": 4, "name": "Town", "storeNumber": None},
                        {
                            "type": 3,
                            "name": "City Gross Uppsala Gränby",
                            "storeNumber": "3208",
                        },
                    ]
                }
            )
        )
        self.assertEqual(
            await client.fetch_stores(session), {"3208": "City Gross Uppsala Gränby"}
        )
        with self.assertRaises(client.CityGrossError):
            await client.fetch_stores(Session(Reply({"sites": []})))

    async def test_response_crosses_the_last_campaign_minute(self):
        before = datetime.fromisoformat("2026-12-27T23:59:59+01:00")
        after = datetime.fromisoformat("2026-12-28T00:00:03+01:00")
        with (
            patch.object(client, "_now", side_effect=[before, after, after]),
            self.assertRaises(client.CampaignChange),
        ):
            await client.fetch_offers(Session(page(product()), Reply([])), "3208")

    async def test_public_only_accurate_bundle_and_leaflet(self):
        leaflet = {
            "store": 3208,
            "availableFrom": "2026-12-21T00:00:00",
            "availableTo": "2026-12-27T00:00:00",
            "link": "https://online.flippingbook.com/view/123/",
        }
        session = Session(
            page(product()),
            Reply(
                [
                    {
                        **leaflet,
                        "store": 3235,
                        "link": "https://online.flippingbook.com/view/456/",
                    },
                    leaflet,
                ]
            ),
        )
        data = await client.fetch_offers(session, "3208")
        self.assertEqual(data["leaflet"], leaflet["link"])
        (offer,) = data["offers"]
        self.assertEqual(offer["price"], "5 för 59 kr + pant")
        # A current price alone is not evidence of an ordinary price.
        self.assertEqual(
            offer["pricing"],
            {
                "quantity": 5,
                "unit": "st",
                "total": 59,
                "limit": 2,
                "deposit": 3,
                "ordinary": None,
                "saving": None,
                "comparison": None,
                "comparison_unit": None,
            },
        )
        self.assertFalse(offer["member"])
        self.assertIn("2", offer["terms"])
        self.assertEqual(offer["valid_to"], "2026-12-27")
        self.assertEqual(
            offer["image"], "https://www.citygross.se/images/products/test.jpg"
        )
        for url, options in session.requests:
            self.assertTrue(url.startswith("https://www.citygross.se/api/v1/"))
            self.assertFalse(options["allow_redirects"])
            self.assertEqual(options["params"]["store"], "3208")
            self.assertNotIn("cookies", options)
            self.assertNotIn("auth", options)

    async def test_bundle_saving_is_for_the_whole_offer_excluding_deposit(self):
        item = product()
        prices = item["productStoreDetails"]["prices"]
        prices["ordinaryPrice"] = {"unit": "PCE", "price": 18.85}
        promo = prices["promotions"][0]
        promo.update(minQuantity=3, value=49.95, membersOnly=True)
        promo["priceDetails"].update(
            price=16.65, comparativePrice=11.1, comparativePriceUnit="LTR"
        )
        data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
        (offer,) = data["offers"]
        self.assertEqual(offer["price"], "3 för 49,95 kr + pant")
        self.assertTrue(offer["member"])
        self.assertEqual(
            offer["pricing"],
            {
                "quantity": 3,
                "unit": "st",
                "total": 49.95,
                "limit": 2,
                "deposit": 3,
                "ordinary": 18.85,
                "saving": 6.6,
                "comparison": 11.1,
                "comparison_unit": "l",
            },
        )
        self.assertNotIn("fit", offer)
        json.dumps(data, allow_nan=False)

    async def test_ordinary_price_must_be_comparable_and_higher_to_show_saving(self):
        item = product()
        prices = item["productStoreDetails"]["prices"]
        promo = prices["promotions"][0]
        promo["priceDetails"].update(comparativePrice=5, comparativePriceUnit="???")
        for ordinary in (
            {"price": 30},
            {"price": 30, "unit": "KGM"},
            {"price": "30", "unit": "PCE"},
            {"price": 11.8, "unit": "PCE"},
            {"price": 1, "unit": "PCE"},
            {"price": float("inf"), "unit": "PCE"},
            {"price": True, "unit": "PCE"},
            "unknown",
        ):
            with self.subTest(ordinary=ordinary):
                prices["ordinaryPrice"] = ordinary
                data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
                pricing = data["offers"][0]["pricing"]
                self.assertIsNone(pricing["saving"])
                self.assertIsNone(pricing["comparison"])
                self.assertIsNone(pricing["comparison_unit"])
                json.dumps(data, allow_nan=False)

    async def test_variable_weight_price_and_saving_are_per_kilogram(self):
        item = product()
        item.pop("returnablePackageDepositInformation")
        prices = item["productStoreDetails"]["prices"]
        prices["ordinaryPrice"] = {"unit": "KGM", "price": 79.9}
        promo = prices["promotions"][0]
        promo.update(
            effectType="PriceChangeAll",
            minQuantity=1,
            value=49.95,
            maxAppliedPerReceipt=0,
            priceDetails={
                "unit": "KGM",
                "comparativePrice": 49.95,
                "comparativePriceUnit": "KGM",
            },
        )
        data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
        (offer,) = data["offers"]
        self.assertEqual(offer["price"], "49,95 kr/kg")
        self.assertEqual(
            offer["pricing"],
            {
                "quantity": 1,
                "unit": "kg",
                "total": 49.95,
                "limit": None,
                "deposit": None,
                "ordinary": 79.9,
                "saving": 29.95,
                "comparison": 49.95,
                "comparison_unit": "kg",
            },
        )

    async def test_conflicting_unit_price_and_unknown_terms(self):
        item = product()
        prices = item["productStoreDetails"]["prices"]
        prices["ordinaryPrice"] = {"unit": "PCE", "price": 25}
        promo = prices["promotions"][0]
        promo.update(minQuantity=3, value=50)
        promo["priceDetails"].update(price=16.67)
        prices["promotions"].extend(
            [
                {**promo, "id": "coupon", "couponId": "coupon"},
                {**promo, "id": "minimum", "minAmount": 500},
                {**promo, "id": "limit", "maxAppliedPerReceipt": "1"},
                {
                    **promo,
                    "id": "conflict",
                    "priceDetails": {"unit": "PCE", "price": 19},
                },
            ]
        )
        data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
        # A rounded per-item figure can differ by up to half an öre per item.
        self.assertEqual([o["pricing"]["saving"] for o in data["offers"]], [25, None])
        options = match_items(["3 st Testdryck"], data["offers"])[0]["offers"]
        self.assertEqual(options[0]["row_cost"]["total"], 59)
        self.assertNotIn("row_cost", options[1])

    async def test_unpriced_deposit_cannot_be_treated_as_free_when_estimating(self):
        for value in ("unknown", -1, 0.001, None, False):
            with self.subTest(value=value):
                item = product()
                item["returnablePackageDepositInformation"]["salesPrice"] = value
                data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
                (offer,) = match_items(["5 st Testdryck"], data["offers"])[0]["offers"]
                self.assertNotIn("row_cost", offer)
                self.assertTrue(offer["pricing"]["uncertain"])
                self.assertIn("+ pant", offer["price"])

    async def test_empty_deposit_record_differs_from_no_deposit(self):
        for info in (None, {}, {"salesPrice": 0}):
            with self.subTest(info=info):
                item = product()
                item["returnablePackageDepositInformation"] = info
                data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
                (offer,) = match_items(["5 st Testdryck"], data["offers"])[0]["offers"]
                if info == {}:
                    self.assertNotIn("row_cost", offer)
                    self.assertIn("+ pant", offer["price"])
                else:
                    self.assertEqual(offer["row_cost"]["total"], 59)
                    self.assertNotIn("+ pant", offer["price"])

    async def test_explicit_web_only_label_on_additional_product_image(self):
        item = product()
        item["images"].append({"url": "test-galler-endast-citygrossse.jpg"})
        data = await client.fetch_offers(Session(page(item), Reply([])), "3208")
        (offer,) = data["offers"]
        self.assertTrue(offer["online_only"])
        self.assertTrue(offer["image"].endswith("/test.jpg"))

    async def test_both_prices_expiry_and_web_only(self):
        item = product()
        item["images"] = [{"url": "kaffe-galler-endast-citygrossse.jpg"}]
        item.pop("returnablePackageDepositInformation")
        promos = item["productStoreDetails"]["prices"]["promotions"]
        promos.extend(
            [
                {
                    **promos[0],
                    "id": "other",
                    "membersOnly": True,
                    "minQuantity": 1,
                    "value": 19.95,
                    "effectType": "PriceChangeAll",
                    "priceDetails": {"unit": "KGM"},
                },
                {**promos[0], "id": "expired", "to": "2026-12-22T23:59:00+01:00"},
                {**promos[0], "id": "future", "from": "2026-12-24T00:00:00+01:00"},
            ]
        )
        result = await client.fetch_offers(
            Session(page(item), Reply(None, 503)), "3208"
        )
        self.assertIsNone(result["leaflet"])
        self.assertEqual(
            [(o["member"], o["price"]) for o in result["offers"]],
            [(False, "5 för 59 kr"), (True, "19,95 kr/kg")],
        )
        self.assertTrue(result["offers"][1]["online_only"])
        self.assertIn("2 kg", result["offers"][1]["terms"])

    async def test_empty_week_is_not_the_same_as_a_broken_campaign_schema(self):
        data = await client.fetch_offers(Session(page(), Reply([])), "3208")
        self.assertEqual(data["offers"], [])
        item = product()
        item["productStoreDetails"]["prices"]["promotions"][0]["effectType"] = "Unknown"
        with self.assertRaises(client.CityGrossError):
            await client.fetch_offers(Session(page(item), Reply([])), "3208")

    async def test_bounded_download_and_rejection_of_non_numeric_prices(self):
        with (
            patch.object(client, "_MAX_BYTES", 20),
            self.assertRaises(client.CityGrossError),
        ):
            await client.fetch_offers(Session(page(product())), "3208")
        item = product()
        item["productStoreDetails"]["prices"]["promotions"][0]["value"] = "59"
        with self.assertRaises(client.CityGrossError):
            await client.fetch_offers(Session(page(item)), "3208")

    async def test_reject_foreign_urls_and_wrong_store(self):
        item = product()
        item.update(url="//example.com/x", images=[{"url": "../invalid"}])
        leaf = {
            "store": 3208,
            "availableFrom": "2026-12-21",
            "availableTo": "2026-12-27",
            "link": "https://online.flippingbook.com.example.org/view/123/",
        }
        data = await client.fetch_offers(Session(page(item), Reply([leaf])), "3208")
        self.assertIsNone(data["leaflet"])
        self.assertFalse(data["offers"][0]["image"])
        self.assertFalse(data["offers"][0]["url"])
        item["productStoreDetails"]["id"] = "3235"
        with self.assertRaises(client.CityGrossError):
            await client.fetch_offers(Session(page(item)), "3208")

    async def test_invalid_store_or_broken_response(self):
        for store, session in [
            ("3208&store=3235", Session()),
            ("3208", Session(Reply(None, 302))),
            ("3208", Session(Reply({"message": "unavailable"}))),
            ("3208", Session(page(total=1))),
            ("3208", Session(page(product(), total=999999))),
        ]:
            with self.assertRaises(client.CityGrossError):
                await client.fetch_offers(session, store)

    async def test_next_page_and_duplicate_rejection(self):
        with patch.object(client, "PAGE_SIZE", 1):
            first = product()
            second = {**first, "id": "second_ST"}
            session = Session(
                page(first, total=2), page(second, total=2, number=1), Reply([])
            )
            self.assertEqual(
                len((await client.fetch_offers(session, "3208"))["offers"]), 2
            )
            self.assertEqual(session.requests[1][1]["params"]["skip"], 1)
            with self.assertRaises(client.CityGrossError):
                await client.fetch_offers(
                    Session(page(first, total=2), page(first, total=2, number=1)),
                    "3208",
                )
