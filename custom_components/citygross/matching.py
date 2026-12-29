"""Suggest store promotions from shopping list text, entirely in memory."""

import re
import unicodedata
from decimal import Decimal

_WORD = re.compile(r"[^\W\d_]+")
# Allow a comma after a name without starting inside a decimal number.
_START = r"(?<!\d)(?<!\d[.,])"
_PERCENT = re.compile(_START + r"(\d+(?:[.,]\d+)?)\s*%")
_SCALE = {
    alias: (dimension, factor)
    for dimension, factor, aliases in (
        ("g", 1, ("g", "gram")),
        ("g", 100, ("hg", "hekto", "hektogram")),
        ("g", 1000, ("kg", "kilo", "kilogram")),
        ("ml", 1, ("ml", "milliliter")),
        ("ml", 10, ("cl", "centiliter")),
        ("ml", 100, ("dl", "deciliter")),
        ("ml", 1000, ("l", "liter")),
    )
    for alias in aliases
}
_MEASURE = re.compile(
    _START
    + r"((?:\d{1,3}[ \u00a0\u202f]\d{3}|\d{1,6})(?:[.,]\d{1,4})?)"
    + rf"\s*({'|'.join(_SCALE)})\b"
)
_RECIPE = re.compile(_START + r"\d+(?:[.,]\d+)?\s*(?:msk|tsk|krm|påse|påsar)\b")
_PIECES = r"(?:st|styck|stycken|pkt|paket|förp|förpackning(?:ar)?|fp)"
_COUNT = re.compile(_START + rf"(\d{{1,6}})\s*(?:{_PIECES}(?:\s*x)?\b|x\b|[×*])")
_LEADING_COUNT = re.compile(r"^\s*(\d{1,6})\s+(?=[^\W\d_])")
_APPROXIMATE = re.compile(r"\b(?:ca\.?|cirka)\s*(?=\d)")
_RANGE = re.compile(r"\d\s*[-–/]\s*\d")
_PACK = re.compile(_START + r"(\d{1,4})\s*-?\s*(?:p|pack)\b")
_MULTIPACK = re.compile(rf"\d\s*(?:{_PIECES}\s*)?[x×*]\s*\d")
_PACK_ORDER = {"exact": 0, "unknown": 1, "different": 2}
type _Size = tuple[str, Decimal]


def _normalize(text: str) -> str:
    return unicodedata.normalize("NFC", text.casefold())


def _words(text: str) -> set[str]:
    clean = _MEASURE.sub(" ", _RECIPE.sub(" ", _APPROXIMATE.sub("", text)))
    return set(_WORD.findall(_COUNT.sub(" ", _PACK.sub(" ", clean))))


def _size(text: str) -> _Size | None:
    """Compare one explicit package size, keeping mass and volume distinct."""
    if _APPROXIMATE.search(text) or _RANGE.search(text):
        return None
    sizes = {("pack", Decimal(n)) for n in _PACK.findall(text)}
    for value, unit in _MEASURE.findall(text):
        dimension, scale = _SCALE[unit]
        amount = Decimal("".join(value.split()).replace(",", "."))
        sizes.add((dimension, amount * scale))
    if len(sizes) != 1:
        return None
    size = sizes.pop()
    return size if size[1] > 0 else None


def _request(text: str) -> tuple[_Size | None, int | None]:
    """Keep package size and purchase count separate in a shopping list row."""
    if _APPROXIMATE.search(text) or _RANGE.search(text) or _RECIPE.search(text):
        return None, None
    clean = _MEASURE.sub(" ", _PERCENT.sub(" ", _PACK.sub(" ", text)))
    counts = _COUNT.findall(clean)
    counts.extend(_LEADING_COUNT.findall(_COUNT.sub(" ", clean)))
    if not counts:
        return _size(text), None
    # In "1 st kaffe 2x250 g", 250 g describes one part of a multipack.
    # It establishes neither a single package size nor a total weight.
    count = int(counts[0])
    if (
        not count
        or len(counts) > 1
        or (_MULTIPACK.search(text) and len(_MEASURE.findall(text)) > 1)
    ):
        return None, None
    return _size(text), count


def _percentages(text: str) -> set[Decimal]:
    """Keep product variants such as 0,5% and 3% distinct."""
    return {Decimal(value.replace(",", ".")) for value in _PERCENT.findall(text)}


def _fit(
    wanted: _Size | None, count: int | None, size: _Size | None, pricing: dict
) -> dict:
    """Describe the list row for this offer, never on the shared offer itself."""
    pack = quantity = "unknown"
    requested: float | None = count
    if pricing.get("unit") == "kg":
        # A price per kilogram applies to fractions too. A piece count does
        # not tell us the actual weight of a variable-weight purchase.
        requested = (
            float(wanted[1] / 1000)
            if count is None and wanted and wanted[0] == "g"
            else None
        )
    elif wanted and size:
        pack = "exact" if wanted == size else "different"
    if requested is not None:
        short = pricing.get("unit") == "st" and requested < pricing["quantity"]
        quantity = "short" if short else "enough"
    return {"pack": pack, "quantity": quantity, "requested": requested}


def _partial_purchase(fit: dict, pricing: dict) -> bool:
    """Prefer a price that covers the whole row without extra purchases."""
    requested = fit["requested"]
    quantity = pricing.get("quantity", 1)
    if requested is None:
        return quantity > 1
    if pricing.get("unit") == "st" and requested % quantity:
        return True
    limit = pricing.get("limit")
    return limit is not None and requested > limit * quantity


def match_items(items: list[str], offers: list[dict]) -> list[dict]:
    """Keep row order and suggest up to five offers per row, best names first."""
    catalog = []
    for offer in offers:
        if offer.get("online_only"):
            continue
        title = _normalize(offer["name"])
        subtitle = _normalize(offer.get("subtitle") or "")
        name = _words(title)
        details = _words(_normalize(offer.get("brand") or "")) | _words(subtitle)
        # A category can confirm a product word, never add a searchable word.
        category = _words(_normalize(offer.get("category") or ""))
        confirmed = category & (name | details)
        # Julprinskorv is a match for prinskorv. Arbitrary suffixes like smör
        # in jordnötssmör would also match unrelated products.
        seasonal = {
            word[3:] for word in name if word.startswith("jul") and len(word) >= 7
        }
        description = f"{title} {subtitle}"
        size = None if _MULTIPACK.search(description) else _size(description)
        variants = _percentages(description)
        catalog.append(
            (
                offer,
                name,
                name | details | seasonal,
                variants,
                size,
                category,
                confirmed,
            )
        )

    results = []
    for item in items:
        text = _normalize(item)
        words, percentages = _words(text), _percentages(text)
        wanted, count = _request(text)
        candidates = []
        for offer, name, searchable, variants, size, category, confirmed in catalog:
            if not words or not words <= searchable or not percentages <= variants:
                continue
            pricing = offer.get("pricing") or {}
            fit = _fit(wanted, count, size, pricing)
            # Missing groups and seasonal aliases within the right group
            # are neutral. Only a literal product word can narrow the list.
            direct = None
            if len(words) == 1 and category:
                if words <= confirmed:
                    direct = True
                elif not words <= category:
                    direct = False
            rank = (
                _PACK_ORDER[fit["pack"]],
                not direct,
                fit["quantity"] == "short",
                words != name,
                not words <= name,
                _partial_purchase(fit, pricing),
                bool(offer.get("member")),
            )
            suggestion = {**offer, "fit": fit} if pricing else offer
            candidates.append((rank, suggestion, direct))
        candidates.sort(key=lambda pair: pair[0])
        # Only narrow the results when the best package also has a direct
        # category match. Keep unknown categories, omit incidental flavours.
        if candidates and candidates[0][2]:
            candidates = [c for c in candidates if c[2] is not False]
        results.append({"item": item, "offers": [o for _, o, _ in candidates[:5]]})
    return results
