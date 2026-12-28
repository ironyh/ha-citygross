"""Suggest store promotions from shopping list text, entirely in memory."""

import re
import unicodedata
from decimal import Decimal

_TOKEN = re.compile(r"[^\W\d_]+|\d+(?:[.,]\d+)?")
_PERCENT = re.compile(r"(\d+(?:[.,]\d+)?)\s*%")
_UNITS = {
    "g",
    "hg",
    "kg",
    "ml",
    "cl",
    "dl",
    "l",
    "liter",
    "st",
    "stycken",
    "pkt",
    "förp",
    "x",
}


def _words(text: str) -> set[str]:
    tokens = _TOKEN.findall(unicodedata.normalize("NFC", text.casefold()))
    return {
        word
        for i, word in enumerate(tokens)
        if not word[0].isdigit()
        and not (i and word in _UNITS and tokens[i - 1][0].isdigit())
    }


def _percentages(text: str) -> set[Decimal]:
    """Keep product variants such as 0,5% and 3% distinct."""
    return {Decimal(value.replace(",", ".")) for value in _PERCENT.findall(text)}


def match_items(items: list[str], offers: list[dict]) -> list[dict]:
    """Keep row order and suggest up to five offers per row, best names first."""
    catalog = []
    for offer in offers:
        name = _words(offer["name"])
        details = _words(offer.get("brand") or "") | _words(offer.get("subtitle") or "")
        # Julprinskorv is a match for prinskorv. Arbitrary suffixes like smör
        # in jordnötssmör would also match unrelated products.
        seasonal = {
            word[3:] for word in name if word.startswith("jul") and len(word) >= 7
        }
        variants = _percentages(offer["name"]) | _percentages(
            offer.get("subtitle") or ""
        )
        catalog.append((offer, name, name | details | seasonal, variants))

    results = []
    for item in items:
        words = _words(item)
        percentages = _percentages(item)
        candidates = [
            (offer, name)
            for offer, name, searchable, variants in catalog
            if words and words <= searchable and percentages <= variants
        ]
        candidates.sort(
            key=lambda pair: (words != pair[1], not words.issubset(pair[1]))
        )
        results.append({"item": item, "offers": [offer for offer, _ in candidates[:5]]})
    return results
