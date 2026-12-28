"""Choose a public store without an account."""

import re

import aiohttp
import probatio
from homeassistant.components.todo import TodoItem
from homeassistant.config_entries import (
    ConfigEntryState,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.aiohttp_client import async_create_clientsession
from homeassistant.helpers.selector import (
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
)

from . import CityGrossEntry
from .client import CityGrossError, fetch_stores
from .const import DOMAIN, STORE
from .matching import match_items
from .share import InvalidShare, SharedItem, parse_share
from .todo import ShoppingList


class CityGrossConfigFlow(ConfigFlow, domain=DOMAIN):
    """One config entry per store."""

    VERSION = 1
    stores: dict[str, str] | None = None

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: CityGrossEntry) -> OptionsFlow:
        """Paste a snapshot in HA's admin configuration UI."""
        return ImportFlow()

    async def async_step_user(self, user_input: dict | None = None) -> ConfigFlowResult:
        """Show the store catalog and reject unknown or duplicate choices."""
        if self.stores is None:
            session = async_create_clientsession(
                self.hass, auto_cleanup=False, cookie_jar=aiohttp.DummyCookieJar()
            )
            try:
                self.stores = await fetch_stores(session)
            except CityGrossError:
                return self.async_abort(reason="cannot_connect")
            finally:
                session.detach()
        if not self.stores:
            return self.async_abort(reason="cannot_connect")
        if user_input is not None:
            store = user_input[STORE]
            if store not in self.stores:
                return self.async_abort(reason="invalid_store")
            await self.async_set_unique_id(store)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(
                title=self.stores[store], data={STORE: store}
            )
        options = [
            SelectOptionDict(value=key, label=name)
            for key, name in sorted(self.stores.items(), key=lambda pair: pair[1])
        ]
        return self.async_show_form(
            step_id="user",
            data_schema=probatio.Schema(
                {
                    probatio.Required(STORE): SelectSelector(
                        SelectSelectorConfig(
                            options=options, mode=SelectSelectorMode.DROPDOWN
                        )
                    )
                }
            ),
        )


def _plain(value: str) -> str:
    """Keep external labels out of HA Markdown links, HTML and images."""
    value = re.sub(r"https?://\S+", " ", value, flags=re.IGNORECASE)
    return " ".join(re.sub(r"[^\w %,/+\-]|_", " ", value).split())[:100]


class ImportFlow(OptionsFlow):
    """Keep the pending rows in memory only until confirmation."""

    _revision: object
    _additions: list[TodoItem]
    _skipped: int

    def _shopping(self) -> ShoppingList | None:
        entry: CityGrossEntry = self.config_entry
        if entry.state != ConfigEntryState.LOADED:
            return None
        return entry.runtime_data.shopping

    async def _compare(self, rows: list[SharedItem]) -> ConfigFlowResult:
        """Finish without saving or exposing anything from the paste."""
        entry: CityGrossEntry = self.config_entry
        if (active := entry.runtime_data.catalog()) is None:
            return self.async_abort(reason="offers_unavailable")
        # Use the product's original position, even when skipping checked rows.
        open_rows = {
            index: row.summary
            for index, row in enumerate(rows, start=1)
            if not row.completed
        }
        matches = await self.hass.async_add_executor_job(
            match_items,
            list(open_rows.values()),
            active["offers"],
        )
        hits = [
            (index, match["offers"][0])
            for index, match in zip(open_rows, matches, strict=True)
            if match["offers"]
        ]
        if not hits:
            return self.async_abort(reason="no_matches")
        suggestions = []
        for index, offer in hits[:10]:
            details = [
                offer["name"],
                offer.get("brand"),
                offer.get("subtitle"),
                offer["price"],
                "PRIO" if offer["member"] else "",
                offer.get("terms"),
                offer["valid_to"],
            ]
            suggestions.append(
                f"- {index} · " + " · ".join(_plain(v) for v in details if v)
            )
        return self.async_abort(
            reason="compared",
            description_placeholders={
                "store": _plain(entry.title),
                "matched": str(len(hits)),
                "open": str(len(open_rows)),
                "suggestions": "\n".join(suggestions),
            },
        )

    async def async_step_init(self, user_input: dict | None = None) -> ConfigFlowResult:
        """Parse the whole snapshot before proposing additions."""
        if self.config_entry.state != ConfigEntryState.LOADED:
            return self.async_abort(reason="unavailable")
        errors = {}
        placeholders = {
            "store": _plain(self.config_entry.title),
            "vouchers_url": "https://www.citygross.se/mina-sidor/rabattkuponger",
        }
        if user_input is not None:
            try:
                rows = parse_share(user_input["text"])
            except InvalidShare as err:
                if err.line is not None:
                    errors["text"] = "invalid_row"
                    placeholders["line"] = str(err.line)
                else:
                    errors["text"] = "invalid_share"
            else:
                if user_input.get("compare_only"):
                    return await self._compare(rows)
                if (shopping := self._shopping()) is None:
                    return self.async_abort(reason="unavailable")
                self._revision = shopping.revision
                self._additions = shopping.additions(
                    rows, include_completed=user_input.get("include_completed", False)
                )
                self._skipped = len(rows) - len(self._additions)
                if not self._additions:
                    return self.async_abort(reason="nothing_new")
                return await self.async_step_confirm()

        return self.async_show_form(
            step_id="init",
            description_placeholders=placeholders,
            data_schema=probatio.Schema(
                {
                    probatio.Required("text"): TextSelector(
                        TextSelectorConfig(multiline=True)
                    ),
                    probatio.Optional("include_completed", default=False): bool,
                    probatio.Optional("compare_only", default=False): bool,
                }
            ),
            errors=errors,
        )

    async def async_step_confirm(
        self, user_input: dict | None = None
    ) -> ConfigFlowResult:
        """Refuse a stale preview, including after an entry reload."""
        if user_input is None:
            return self.async_show_form(
                step_id="confirm",
                description_placeholders={
                    "store": _plain(self.config_entry.title),
                    "count": str(len(self._additions)),
                    "skipped": str(self._skipped),
                },
                data_schema=probatio.Schema({}),
                last_step=True,
            )
        if (shopping := self._shopping()) is None:
            return self.async_abort(reason="unavailable")
        try:
            if not await shopping.async_import(self._revision, self._additions):
                return self.async_abort(reason="changed")
        except HomeAssistantError:
            return self.async_abort(reason="save_failed")
        return self.async_create_entry(title="", data=dict(self.config_entry.options))
