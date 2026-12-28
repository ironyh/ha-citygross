"""One editable, local shopping list per store."""

import asyncio
from collections import Counter
from dataclasses import replace
from uuid import uuid4

from homeassistant.components.todo import (
    TodoItem,
    TodoItemStatus,
    TodoListEntity,
    TodoListEntityFeature,
)
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.entity import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import CityGrossEntry, list_store
from .const import DOMAIN, STORE
from .share import SharedItem


async def async_setup_entry(
    hass: HomeAssistant,
    entry: CityGrossEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Load a single list for this store."""
    async_add_entities([ShoppingList(hass, entry)])


def _index(items: list[TodoItem], uid: str | None) -> int:
    for index, row in enumerate(items):
        if row.uid == uid:
            return index
    raise ServiceValidationError(translation_domain=DOMAIN, translation_key="changed")


class ShoppingList(TodoListEntity):
    """Persist only HA row identities, summaries and check marks."""

    _attr_has_entity_name = True
    _attr_translation_key = "shopping"
    _attr_should_poll = False
    _attr_supported_features = (
        TodoListEntityFeature.CREATE_TODO_ITEM
        | TodoListEntityFeature.UPDATE_TODO_ITEM
        | TodoListEntityFeature.DELETE_TODO_ITEM
        | TodoListEntityFeature.MOVE_TODO_ITEM
    )

    def __init__(self, hass: HomeAssistant, entry: CityGrossEntry) -> None:
        self._data = entry.runtime_data
        self._storage = list_store(hass, entry)
        self._lock = asyncio.Lock()
        self.revision = object()
        number = entry.data[STORE]
        self._attr_unique_id = f"{number}_shopping"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, number)}, name=entry.title
        )

    async def async_added_to_hass(self) -> None:
        """Validate saved data before accepting any edits."""
        await super().async_added_to_hass()
        raw = await self._storage.async_load()
        items: list[TodoItem] = []
        seen: set[str] = set()
        if raw is not None:
            if not isinstance(raw, list):
                raise HomeAssistantError("Invalid City Gross list")
            for row in raw:
                if (
                    not isinstance(row, dict)
                    or not isinstance(uid := row.get("uid"), str)
                    or not uid
                    or uid in seen
                    or not isinstance(row.get("summary"), str)
                    or row.get("status") not in tuple(TodoItemStatus)
                ):
                    raise HomeAssistantError("Invalid City Gross list item")
                seen.add(uid)
                items.append(
                    TodoItem(
                        summary=row["summary"],
                        uid=uid,
                        status=TodoItemStatus(row["status"]),
                    )
                )
        self._attr_todo_items = items
        self._data.shopping = self

    async def async_will_remove_from_hass(self) -> None:
        """Drain any write before reloading or deleting this entry."""
        async with self._lock:
            self._data.shopping = None
        await super().async_will_remove_from_hass()

    async def _save(self, items: list[TodoItem]) -> None:
        if self._data.shopping is not self:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="invalid_list"
            )
        rows = [{"uid": i.uid, "summary": i.summary, "status": i.status} for i in items]
        await self._storage.async_save(rows)
        # HA Store can log an I/O failure without raising it to the caller.
        if await self._storage.async_load() != rows:
            raise HomeAssistantError(
                translation_domain=DOMAIN, translation_key="save_failed"
            )
        self._attr_todo_items = items
        self.revision = object()
        self.async_write_ha_state()

    async def async_create_todo_item(self, item: TodoItem) -> None:
        async with self._lock:
            await self._save([*(self.todo_items or []), replace(item, uid=uuid4().hex)])

    async def async_update_todo_item(self, item: TodoItem) -> None:
        # HA builds a full row from the current state before calling us,
        # even when the caller only changed one field.
        original = self.todo_items or []
        expected = original[_index(original, item.uid)]
        async with self._lock:
            items = list(self.todo_items or [])
            index = _index(items, item.uid)
            if items[index] != expected:
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="changed"
                )
            items[index] = item
            await self._save(items)

    async def async_delete_todo_items(self, uids: list[str]) -> None:
        removed = set(uids)
        expected = {i.uid: i for i in self.todo_items or [] if i.uid in removed}
        async with self._lock:
            # Clearing checked items must not delete an item just reopened.
            if any(
                i != expected.get(i.uid)
                for i in self.todo_items or []
                if i.uid in removed
            ):
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="changed"
                )
            await self._save([i for i in self.todo_items or [] if i.uid not in removed])

    async def async_move_todo_item(
        self, uid: str, previous_uid: str | None = None
    ) -> None:
        async with self._lock:
            items = list(self.todo_items or [])
            item = items.pop(_index(items, uid))
            items.insert(
                0 if previous_uid is None else _index(items, previous_uid) + 1, item
            )
            await self._save(items)

    def additions(
        self, snapshot: list[SharedItem], *, include_completed: bool
    ) -> list[TodoItem]:
        """Preserve multiplicity while respecting local check marks."""
        counts = Counter(
            (i.summary, i.status == TodoItemStatus.COMPLETED)
            for i in self.todo_items or []
        )
        # Match identical states first. If only a checked copy exists and
        # the snapshot has both states, keep the new open row.
        unmatched = []
        for row in snapshot:
            key = row.summary, row.completed
            if counts[key]:
                counts[key] -= 1
            else:
                unmatched.append(row)
        result = []
        for row in unmatched:
            key = row.summary, not row.completed
            if counts[key]:
                counts[key] -= 1
                continue
            # Only filter completed additions after existing checked copies
            # have been paired with the corresponding rows in the snapshot.
            if row.completed and not include_completed:
                continue
            status = (
                TodoItemStatus.COMPLETED
                if row.completed
                else TodoItemStatus.NEEDS_ACTION
            )
            result.append(TodoItem(summary=row.summary, uid=uuid4().hex, status=status))
        return result

    async def async_import(self, revision: object, additions: list[TodoItem]) -> bool:
        """Append exactly the approved preview or require another review."""
        async with self._lock:
            if self.revision is not revision or self._data.shopping is not self:
                return False
            await self._save([*(self.todo_items or []), *additions])
            return True
