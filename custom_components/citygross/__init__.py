"""Public City Gross promotions and local matching for Home Assistant."""

import logging
from datetime import timedelta
from typing import TYPE_CHECKING, Any

import aiohttp
import probatio
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN, Platform
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_create_clientsession
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.loader import async_get_loaded_integration
from homeassistant.setup import async_when_setup

from .account_panel import ACCOUNT_PANEL, AccountPanel
from .client import (
    CampaignChange,
    CityGrossError,
    current_catalog,
    fetch_offers,
    next_change,
    refresh_delay,
)
from .const import DOMAIN, STORE
from .matching import match_items

if TYPE_CHECKING:
    from .todo import ShoppingList

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
_PLATFORMS = [Platform.SENSOR, Platform.TODO]


class StoreData:
    """Keep local shopping independent of public campaign availability."""

    def __init__(self, offers: DataUpdateCoordinator[dict[str, Any]]) -> None:
        self.offers = offers
        self.shopping: ShoppingList | None = None

    def catalog(self) -> dict[str, Any] | None:
        """Check dates even between coordinator refreshes or with polling off."""
        if not self.offers.last_update_success or self.offers.data is None:
            return None
        return current_catalog(self.offers.data)


type CityGrossEntry = ConfigEntry[StoreData]


def list_store(hass: HomeAssistant, entry: CityGrossEntry) -> Store[list[dict]]:
    """Store the list separately from config and public data."""
    return Store(
        hass, 1, f"{DOMAIN}.{entry.entry_id}", private=True, atomic_writes=True
    )


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register response-only actions. The catalog is the only cached data."""
    hass.data[ACCOUNT_PANEL] = AccountPanel(
        str(async_get_loaded_integration(hass, DOMAIN).version)
    )
    async_when_setup(hass, "frontend", hass.data[ACCOUNT_PANEL].setup_assets)

    def catalog(call: ServiceCall) -> dict[str, Any]:
        entry = hass.config_entries.async_get_entry(call.data["config_entry_id"])
        if (
            entry is None
            or entry.domain != DOMAIN
            or entry.state != ConfigEntryState.LOADED
            or (active := entry.runtime_data.catalog()) is None
        ):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="unavailable"
            )
        return {"store": entry.title, **active}

    async def get_offers(call: ServiceCall) -> dict[str, Any]:
        return catalog(call)

    async def match_list(call: ServiceCall) -> dict[str, Any]:
        entity = call.data["list_entity"]
        if not entity.startswith("todo."):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="invalid_list"
            )
        if user_id := call.context.user_id:
            user = await hass.auth.async_get_user(user_id)
            if user is None or not user.permissions.check_entity(entity, POLICY_READ):
                raise Unauthorized(context=call.context, entity_id=entity)
        state = hass.states.get(entity)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="invalid_list"
            )
        response = await hass.services.async_call(
            "todo",
            "get_items",
            {"entity_id": entity, "status": ["needs_action"]},
            blocking=True,
            return_response=True,
            context=call.context,
        )
        result = response.get(entity) if response else None
        rows = result.get("items") if isinstance(result, dict) else None
        if not isinstance(rows, list):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="invalid_list"
            )
        items = [
            text
            for row in rows
            if isinstance(row, dict)
            and row.get("status") == "needs_action"
            and isinstance(text := row.get("summary"), str)
            and text.strip()
        ]
        public = catalog(call)
        valid_until = next_change(public)
        matches = await hass.async_add_executor_job(
            match_items, items, public["offers"]
        )
        return {
            "store": public["store"],
            "leaflet": public["leaflet"],
            "valid_until": valid_until.isoformat(),
            "matches": matches,
        }

    store_field = {probatio.Required("config_entry_id"): str}
    hass.services.async_register(
        DOMAIN,
        "get_offers",
        get_offers,
        schema=probatio.Schema(store_field),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN,
        "match_list",
        match_list,
        schema=probatio.Schema(
            {**store_field, probatio.Required("list_entity"): cv.entity_id}
        ),
        supports_response=SupportsResponse.ONLY,
    )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: CityGrossEntry) -> bool:
    """Poll public promotions independently for each store."""
    session = async_create_clientsession(hass, cookie_jar=aiohttp.DummyCookieJar())

    async def update() -> dict[str, Any]:
        try:
            data = await fetch_offers(session, entry.data[STORE])
            coordinator.update_interval = refresh_delay(data)
            return data
        except CityGrossError as err:
            coordinator.update_interval = timedelta(
                minutes=15 if isinstance(err, CampaignChange) else 60
            )
            raise UpdateFailed("Could not retrieve City Gross offers") from err

    coordinator = DataUpdateCoordinator(
        hass,
        _LOGGER,
        config_entry=entry,
        name=entry.title,
        update_method=update,
        update_interval=timedelta(minutes=60),
        always_update=False,
    )
    entry.runtime_data = StoreData(coordinator)
    # Both actions need current offers even if the count sensor is disabled.
    # The coordinator still respects HA's per-entry polling preference.
    entry.async_on_unload(coordinator.async_add_listener(lambda: None))
    await hass.config_entries.async_forward_entry_setups(entry, _PLATFORMS)
    panel = hass.data[ACCOUNT_PANEL]
    entry.async_on_unload(lambda: panel.remove(hass, entry.entry_id))
    await panel.add(hass, entry.entry_id)
    entry.async_create_background_task(
        hass, coordinator.async_refresh(), f"{DOMAIN} initial offers"
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: CityGrossEntry) -> bool:
    """Stop polling and remove the store's entities."""
    return await hass.config_entries.async_unload_platforms(entry, _PLATFORMS)


async def async_remove_entry(hass: HomeAssistant, entry: CityGrossEntry) -> None:
    """Forget local items only when the user permanently removes this store."""
    await list_store(hass, entry).async_remove()
