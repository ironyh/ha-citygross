"""Small public summary. Full catalog and private matches stay out of state."""

from collections.abc import Callable
from datetime import datetime

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_track_point_in_utc_time
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from . import CityGrossEntry
from .client import next_change
from .const import DOMAIN, STORE


async def async_setup_entry(
    hass: HomeAssistant,
    entry: CityGrossEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the summary for the selected store."""
    async_add_entities([PromotionCount(entry)])


class PromotionCount(CoordinatorEntity, SensorEntity):
    """Count product and campaign combinations, including member prices."""

    _attr_has_entity_name = True
    _attr_translation_key = "offers"
    _attr_icon = "mdi:tag-multiple-outline"

    def __init__(self, entry: CityGrossEntry) -> None:
        super().__init__(entry.runtime_data.offers)
        self._store = entry.runtime_data
        self._cancel_expiry: Callable[[], None] | None = None
        number = entry.data[STORE]
        self._attr_unique_id = f"{number}_offers"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, number)},
            name=entry.title,
        )

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(self._clear_expiry)
        self._count_current()

    @property
    def available(self) -> bool:
        return super().available and self._attr_native_value is not None

    @callback
    def _clear_expiry(self) -> None:
        if self._cancel_expiry is not None:
            self._cancel_expiry()
            self._cancel_expiry = None

    @callback
    def _on_expiry(self, now: datetime) -> None:
        # Local invalidation must work even when network polling is disabled.
        self._cancel_expiry = None
        self._handle_coordinator_update()

    @callback
    def _handle_coordinator_update(self) -> None:
        self._count_current()
        super()._handle_coordinator_update()

    @callback
    def _count_current(self) -> None:
        self._clear_expiry()
        if (data := self._store.catalog()) is None:
            self._attr_native_value = None
            self._attr_extra_state_attributes = {}
            return
        self._attr_native_value = len(data["offers"])
        self._attr_extra_state_attributes = {
            "leaflet": data["leaflet"],
            "member_offers": sum(offer["member"] for offer in data["offers"]),
        }
        self._cancel_expiry = async_track_point_in_utc_time(
            self.hass, self._on_expiry, next_change(data)
        )
