"""Run with Home Assistant Core and local_todo installed. Isolated, no HTTP server."""

import asyncio
import shutil
import tempfile
from pathlib import Path

from homeassistant import bootstrap, config_entries, core, loader
from homeassistant.config_entries import ConfigEntryState
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import service as ha_service
from homeassistant.helpers import translation


async def run(path: str) -> None:
    hass = core.HomeAssistant(path)
    loader.async_setup(hass)
    hass.config.skip_pip = True
    hass.config_entries = config_entries.ConfigEntries(hass, {})
    assert await bootstrap.async_load_base_functionality(hass)
    await bootstrap.async_process_ha_core_config(
        hass, {"time_zone": "Europe/Stockholm"}
    )
    await hass.async_start()

    async def create(domain, data):
        result = await hass.config_entries.flow.async_init(
            domain, context={"source": "user"}
        )
        assert result["type"] == "form", result
        result = await hass.config_entries.flow.async_configure(result["flow_id"], data)
        await hass.async_block_till_done()
        if domain == "citygross" and result["type"] == "create_entry":
            coordinator = result["result"].runtime_data.offers
            async with asyncio.timeout(45):
                while coordinator.data is None and coordinator.last_update_success:
                    await asyncio.sleep(0.1)
        return result

    try:
        owner = await hass.auth.async_create_user("Local smoke test")
        denied = await hass.auth.async_create_user("No access")
        entry = (await create("citygross", {"store": "3208"}))["result"]
        assert entry.state == ConfigEntryState.LOADED, entry.state
        print("Store", entry.title)
        key = {"config_entry_id": entry.entry_id}

        async def service(action, data, user=owner):
            return await hass.services.async_call(
                "citygross",
                action,
                data,
                blocking=True,
                return_response=True,
                context=core.Context(user_id=user.id),
            )

        offers = await service("get_offers", key)
        component = await loader.async_get_integration(hass, "citygross")
        descriptions = await hass.async_add_executor_job(
            ha_service._load_services_files, [component]
        )
        assert "list_entity" in descriptions["citygross"]["match_list"]["fields"]
        for language in ("sv", "en"):
            labels = await translation.async_get_translations(
                hass, language, "services", {"citygross"}
            )
            assert labels["component.citygross.services.match_list.name"] == (
                "Jämför inköpslista" if language == "sv" else "Match shopping list"
            )
        sensors = hass.states.async_all("sensor")
        sensor = next(state for state in sensors if "city_gross" in state.entity_id)
        print(sensor)
        assert int(sensor.state) == len(offers["offers"]) > 0
        assert sensor.attributes["leaflet"] == offers["leaflet"]
        assert (await create("citygross", {"store": "3208"}))[
            "reason"
        ] == "already_configured"
        test = (await create("local_todo", {"todo_list_name": "Grocery test"}))[
            "result"
        ]
        assert test.state == ConfigEntryState.LOADED
        entity = "todo.grocery_test"
        for name in [offers["offers"][0]["name"], "qwertylisttest", "checkofftest"]:
            await hass.services.async_call(
                "todo", "add_item", {"entity_id": entity, "item": name}, blocking=True
            )
        await hass.services.async_call(
            "todo",
            "update_item",
            {"entity_id": entity, "item": "checkofftest", "status": "completed"},
            blocking=True,
        )
        await hass.async_block_till_done()
        target = {**key, "list_entity": entity}
        before = hass.states.get(entity)
        rows = (await service("match_list", target))["matches"]
        assert len(rows) == 2 and any(r["offers"] for r in rows)
        assert any(r["item"] == "qwertylisttest" and not r["offers"] for r in rows)
        assert before == hass.states.get(entity)
        assert "qwertylisttest" not in repr(hass.states.async_all("sensor"))
        try:
            await service("match_list", target, denied)
        except Unauthorized:
            print("Denied user blocked")
        else:
            raise AssertionError("Private list accessible")
        for bad in (
            {"list_entity": sensor.entity_id},
            {"list_entity": "todo.absent"},
            {"config_entry_id": test.entry_id},
        ):
            try:
                await service("match_list", {**target, **bad})
            except ServiceValidationError:
                pass
            else:
                raise AssertionError("Invalid input accepted")
        second = (await create("citygross", {"store": "3235"}))["result"]
        other = await service("get_offers", {"config_entry_id": second.entry_id})
        print(second.title, len(other["offers"]))
        assert other["store"] != offers["store"]
        assert await hass.config_entries.async_unload(second.entry_id)
        assert await service("get_offers", key) == offers
        assert await hass.config_entries.async_unload(entry.entry_id)
        try:
            await service("get_offers", key)
        except ServiceValidationError:
            print("Unloaded store blocked")
        else:
            raise AssertionError("Stale offers accessible")
        print("PASS")
    finally:
        await hass.async_stop(force=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(
            Path(__file__).resolve().parents[1] / "custom_components",
            Path(tmp) / "custom_components",
            ignore=shutil.ignore_patterns("__pycache__"),
        )
        asyncio.run(run(tmp))
