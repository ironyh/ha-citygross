"""Parse a City Gross text snapshot locally, validating all rows before import."""

import re
import unicodedata
from dataclasses import dataclass

MAX_ITEMS = 200
MAX_TEXT_BYTES = 64 * 1024
MAX_SUMMARY_LENGTH = 255

_QUANTITY = re.compile(r"[0-9]+(?:[.,][0-9]+)?")
_ARTICLE = re.compile(r"[A-Za-z0-9]+(?:_[A-Za-z0-9]+)?")
_FREE_TEXT = re.compile(rf"(.{{1,{MAX_SUMMARY_LENGTH}}}) \(\1\)")
_LINK = re.compile(
    r"//|www\.|\b(?:https?|citygross|mailto|tel|sms|data|javascript):"
    r"|\b[a-z][a-z0-9+.-]*:(?=\S)"
    r"|\b(?:[\w-]+\.)+[a-z]{2,}\b",
    re.IGNORECASE,
)


@dataclass(frozen=True, slots=True)
class SharedItem:
    """A row with its catalog code or the name echoed for a free-text item."""

    summary: str
    completed: bool
    article: str


class InvalidShare(ValueError):
    """Report only a physical line number, never the supplied text."""

    def __init__(self, line: int | None = None) -> None:
        self.line = line
        super().__init__(
            "Invalid share" if line is None else f"Invalid share at line {line}"
        )


def _parse_row(row: str, line: int) -> SharedItem:
    if (
        row[0] not in {"⬜", "✅"}
        or not row.endswith(")")
        or "⬜" in row[1:]
        or "✅" in row[1:]
    ):
        raise InvalidShare(line)
    prefix, _, product = row[1:].removeprefix("\ufe0f").partition(", ")
    # Free-text items repeat the entire name, including any parentheses.
    product = product.strip()
    if free_text := _FREE_TEXT.fullmatch(product):
        name = article = free_text[1]
    else:
        name, _, article = product[:-1].rpartition(" (")
        article = article.strip()
        if not _ARTICLE.fullmatch(article):
            raise InvalidShare(line)
    name = name.strip()
    fields = prefix.split(maxsplit=2)
    if (
        not name
        or len(fields) < 2
        or not _QUANTITY.fullmatch(fields[0])
        or "," in fields[1]
    ):
        raise InvalidShare(line)
    summary = f"{fields[0]} {fields[1]} {name}"
    if len(fields) == 3:
        summary += f" ({fields[2].strip()})"
    if len(summary) > MAX_SUMMARY_LENGTH or _LINK.search(summary):
        raise InvalidShare(line)
    return SharedItem(summary, row[0] == "✅", article)


def parse_share(text: str) -> list[SharedItem]:
    """Read an optional title and one or more items without skipping bad rows."""
    if not isinstance(text, str) or len(text) > MAX_TEXT_BYTES:
        raise InvalidShare()
    try:
        size = len(text.encode("utf-8"))
    except UnicodeEncodeError as error:
        raise InvalidShare(text.count("\n", 0, error.start) + 1) from None
    if size > MAX_TEXT_BYTES:
        raise InvalidShare()

    items: list[SharedItem] = []
    title_allowed = True
    text = text.removeprefix("\ufeff").replace("\r\n", "\n")
    for line, raw in enumerate(text.split("\n"), 1):
        if any(unicodedata.category(c) in {"Cc", "Cf", "Zl", "Zp"} for c in raw):
            raise InvalidShare(line)
        row = raw.strip()
        if not row:
            continue
        if title_allowed and row == "City Gross lista":
            title_allowed = False
            continue
        title_allowed = False
        if len(items) >= MAX_ITEMS:
            raise InvalidShare(line)
        items.append(_parse_row(row, line))
    if not items:
        raise InvalidShare()
    return items
