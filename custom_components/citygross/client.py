"""City Gross public web offers. Supply an anonymous, cookie-free session."""

import asyncio
import json
import math
import re
from datetime import date, datetime, timedelta
from decimal import Decimal
from urllib.parse import quote
from zoneinfo import ZoneInfo

import aiohttp

_ORIGIN = "https://www.citygross.se"
_TIME_ZONE = ZoneInfo("Europe/Stockholm")
_STORE = re.compile(r"[0-9]{4}")
PAGE_SIZE = 250
_MAX_PAGES = 8
_MAX_BYTES = 4 * 1024 * 1024
_DATA_ERRORS = (KeyError, TypeError, AttributeError, ValueError, OverflowError)


class CityGrossError(Exception):
    """Public campaign data could not be retrieved reliably."""


class CampaignChange(CityGrossError):
    """Campaign products lack usable prices just after local midnight."""


def _now() -> datetime:
    return datetime.now(_TIME_ZONE)


def _missing_prices() -> CityGrossError:
    # Stores can keep listing last week's products just after midnight.
    # Limit the shorter retry interval to the first local hour.
    error = CampaignChange if _now().hour == 0 else CityGrossError
    return error("No current prices could be read from campaign products")


async def _get(session: aiohttp.ClientSession, path: str, **params):
    try:
        async with session.get(
            _ORIGIN + "/api/v1/" + path,
            params=params,
            headers={"Accept-Encoding": "gzip"},
            allow_redirects=False,
            timeout=aiohttp.ClientTimeout(total=10),
        ) as response:
            if response.status != 200 or response.content_type != "application/json":
                raise CityGrossError("Unexpected response from City Gross")
            body = bytearray()
            async for chunk in response.content.iter_chunked(65536):
                if len(body) + len(chunk) > _MAX_BYTES:
                    raise CityGrossError("City Gross response too large")
                body.extend(chunk)
            return await asyncio.to_thread(json.loads, body)
    except (aiohttp.ClientError, TimeoutError, ValueError, RecursionError) as err:
        raise CityGrossError("Could not read City Gross data") from err


async def fetch_stores(session: aiohttp.ClientSession) -> dict[str, str]:
    """Read physical stores, excluding towns without a store number."""
    data = await _get(session, "sites")
    try:
        stores = {
            str(site["storeNumber"]): site["name"].strip()
            for site in data["sites"]
            if site["type"] == 3
            and _STORE.fullmatch(str(site.get("storeNumber")))
            and site["name"].strip()
        }
    except _DATA_ERRORS as err:
        raise CityGrossError("Invalid City Gross directory") from err
    if not stores:
        raise CityGrossError("No City Gross stores found")
    return stores


async def _leaflet(
    session: aiohttp.ClientSession, store: str, today: date
) -> str | None:
    """A missing or invalid leaflet should not hide the product offers."""
    try:
        for item in await _get(session, "leaflets", store=store):
            if (
                str(item["store"]) == store
                and date.fromisoformat(item["availableFrom"][:10])
                <= today
                <= date.fromisoformat(item["availableTo"][:10])
                and re.fullmatch(
                    r"https://online\.flippingbook\.com/view/[0-9]+/?", item["link"]
                )
            ):
                return item["link"]
    except (CityGrossError, *_DATA_ERRORS):
        pass
    return None


def _amount(value: object) -> float | None:
    """Only expose positive SEK amounts with at most two decimal places."""
    if (
        (type(value) is int or type(value) is float)
        and math.isfinite(value)
        and value > 0
        and round(value, 2) == value
    ):
        return value
    return None


def _pricing(prices: dict, promo: dict, unit: str, deposit: object) -> dict:
    """Compare the complete campaign purchase with the same product and unit."""
    qty, total = promo["minQuantity"], promo["value"]
    details = promo["priceDetails"]
    reference = prices.get("ordinaryPrice")
    ordinary = saving = None
    # currentPrice can itself be discounted. Neither it nor a comparison
    # price per litre is evidence for the ordinary price of one package.
    if isinstance(reference, dict) and reference.get("unit") == details["unit"]:
        ordinary = _amount(reference.get("price"))
        if ordinary is not None:
            difference = Decimal(str(ordinary)) * qty - Decimal(str(total))
            if difference > 0 and math.isfinite(difference):
                saving = float(difference)
    comparison_unit = {"KGM": "kg", "LTR": "l", "PCE": "st"}.get(
        details.get("comparativePriceUnit")
    )
    comparison = _amount(details.get("comparativePrice")) if comparison_unit else None
    deposit_amount = _amount(deposit)
    uncertain = deposit != 0 and deposit_amount is None
    if "price" in details:
        # A rounded per-item figure may drift by half an öre per item.
        each = _amount(details["price"])
        if each is None or abs(Decimal(str(each)) * qty - Decimal(str(total))) > (
            Decimal("0.005") * qty
        ):
            comparison = saving = None
            uncertain = True
    return {
        "quantity": qty,
        "unit": unit,
        "total": total,
        "limit": promo.get("maxAppliedPerReceipt") or None,
        "deposit": deposit_amount,
        **({"uncertain": True} if uncertain else {}),
        "ordinary": ordinary,
        "saving": saving,
        "comparison": comparison,
        "comparison_unit": comparison_unit if comparison else None,
    }


def _product_offers(item: dict, now: datetime) -> list[dict]:
    path = item.get("url") or ""
    url = _ORIGIN + quote(path) if re.fullmatch(r"/matvaror/[\w/-]+", path) else ""
    images = item.get("images") or []
    filename = (images[0].get("url") or "") if images else ""
    image = ""
    if re.fullmatch(r"[\w.-]+\.(?:png|jpe?g|webp)", filename, re.IGNORECASE):
        image = _ORIGIN + "/images/products/" + quote(filename)
    # An explicit web-only label is present in some campaign image names.
    # No label does NOT imply an in-store price.
    online_only = any(
        "-galler-endast-citygrossse." in str(entry.get("url")).lower()
        for entry in images
        if isinstance(entry, dict)
    )
    deposit_info = item.get("returnablePackageDepositInformation")
    # Distinguish no deposit from an indicated deposit with a missing amount.
    deposit: object = 0
    if deposit_info is not None:
        deposit = (
            deposit_info.get("salesPrice") if isinstance(deposit_info, dict) else None
        )
        if type(deposit) not in (int, float):
            deposit = None  # In particular, False is not the price zero.
    category = item.get("category")
    result = []
    prices = item["productStoreDetails"]["prices"]
    for promo in prices["promotions"]:
        start = datetime.fromisoformat(promo["from"])
        end = datetime.fromisoformat(promo["to"])
        # The API ends the final minute at 23:59:00, inclusive.
        expires = end + timedelta(minutes=1)
        if not start <= now < expires:
            continue
        if (
            promo["effectType"] not in {"ItemsTotal", "PriceChangeAll"}
            or promo.get("minAmount")
            or promo.get("couponId")
        ):
            continue  # Do not present an unknown mechanic as a simple price.
        qty, value = promo["minQuantity"], promo["value"]
        unit = {"PCE": "st", "KGM": "kg"}.get(promo["priceDetails"]["unit"])
        if unit is None or (
            qty != 1 and (unit != "st" or promo["effectType"] != "ItemsTotal")
        ):
            continue
        if (
            type(qty) is not int
            or qty < 1
            or _amount(value) is None
            or type(promo["membersOnly"]) is not bool
        ):
            raise CityGrossError("Invalid City Gross campaign price")
        money = f"{value:.2f}".removesuffix(".00").replace(".", ",") + " kr"
        price = f"{qty} för {money}" if qty > 1 else f"{money}/{unit}"
        terms = []
        if limit := promo.get("maxAppliedPerReceipt"):
            if type(limit) is not int or limit < 1:
                continue
            limit_unit = "kg" if unit == "kg" else "köp"
            terms.append(f"Max {limit} {limit_unit} per kvitto")
        if online_only:
            terms.append("Märkt endast citygross.se i produktbilden")
        result.append(
            {
                "id": f"{item['id']}:{promo['id']}",
                "gtin": str(item.get("gtin") or ""),
                "name": item["name"].strip(),
                "brand": (item.get("brand") or "").strip(),
                "category": category.strip() if isinstance(category, str) else "",
                "subtitle": (item.get("subtitle") or "").strip(),
                "price": price + (" + pant" if deposit != 0 else ""),
                "pricing": _pricing(prices, promo, unit, deposit),
                "member": promo["membersOnly"],
                "valid_from": start.date().isoformat(),
                "valid_to": end.date().isoformat(),
                "expires_at": expires.isoformat(),
                "terms": ". ".join(terms),
                "online_only": online_only,
                "image": image,
                "url": url,
            }
        )
    return result


async def fetch_offers(session: aiohttp.ClientSession, store: str) -> dict:
    """Fetch one verified store and keep separate concurrent member prices."""
    if not isinstance(store, str) or not _STORE.fullmatch(store):
        raise CityGrossError("Invalid City Gross store number")
    seen: set[str] = set()
    offers = []
    now = _now()
    total = None
    try:
        async with asyncio.timeout(30):
            for page in range(_MAX_PAGES):
                data = await _get(
                    session,
                    "Loop54/category/2930/products",
                    currentWeekDiscountOnly="true",
                    discountonly="true",
                    skip=page * PAGE_SIZE,
                    store=store,
                    take=PAGE_SIZE,
                )
                if total is None:
                    total = data["totalCount"]
                items = data["items"]
                if (
                    type(total) is not int
                    or not 0 <= total <= PAGE_SIZE * _MAX_PAGES
                    or total != data["totalCount"]
                    or data["currentPage"] != page
                    or data["pageSize"] != PAGE_SIZE
                    or not isinstance(items, list)
                    or len(items) != min(PAGE_SIZE, total - len(seen))
                ):
                    raise CityGrossError("Inconsistent City Gross pages")
                for item in items:
                    if (
                        str(item["productStoreDetails"]["id"]) != store
                        or item["id"] in seen
                    ):
                        raise CityGrossError("Wrong store or repeated product")
                    seen.add(item["id"])
                    offers.extend(_product_offers(item, now))
                if len(seen) == total:
                    break
    except (TimeoutError, *_DATA_ERRORS) as err:
        raise CityGrossError("Could not read City Gross offers") from err
    if total and not offers:
        raise _missing_prices()
    catalog = {
        "offers": offers,
        "leaflet": await _leaflet(session, store, now.date()),
        "date": now.date().isoformat(),
    }
    # A slow response can itself cross the last applicable minute.
    if (active := current_catalog(catalog)) is None:
        raise _missing_prices()
    return {**active, "date": catalog["date"]}


def current_catalog(data: dict) -> dict | None:
    """Keep an expired catalog distinct from an explicitly empty one."""
    now = _now()
    same_day = data["date"] == now.date().isoformat()
    rows = [o for o in data["offers"] if now < datetime.fromisoformat(o["expires_at"])]
    if not rows and (data["offers"] or not same_day):
        return None
    return {
        "offers": rows,
        "leaflet": data["leaflet"] if same_day else None,
    }


def next_change(data: dict) -> datetime:
    """Return the next price or leaflet boundary for a current catalog."""
    now = _now()
    midnight = (now + timedelta(days=1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    return min(
        [midnight, *(datetime.fromisoformat(o["expires_at"]) for o in data["offers"])],
        key=datetime.timestamp,
    )


def refresh_delay(data: dict) -> timedelta:
    """Refresh hourly or just after the next expiry or local midnight."""
    seconds = next_change(data).timestamp() - _now().timestamp()
    return timedelta(seconds=max(30, min(3600, seconds + 2)))
