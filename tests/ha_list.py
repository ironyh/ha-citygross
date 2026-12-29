"""Exercise the local shopping list in isolated HA Core with synthetic inputs."""

import asyncio
import shutil
import sys
import tempfile
from contextlib import ExitStack
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from homeassistant import bootstrap, config_entries, core, loader
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import translation
from homeassistant.util.file import WriteError

VOUCHERS_URL = "https://www.citygross.se/mina-sidor/rabattkuponger"
ROW = "⬜ 2 st , Tvål (A2)"
TEXT = f"City Gross lista\n{ROW}\n{ROW}\n✅ 1 st , Te (A3)"
ANDROID_SHARE = "\n ⬜ 1 st , Havregryn (100132321_ST)\n ✅ 1 st , Banan (Banan)"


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
    entries = hass.config_entries
    options = entries.options

    async def create(store):
        form = await entries.flow.async_init("citygross", context={"source": "user"})
        result = await entries.flow.async_configure(form["flow_id"], {"store": store})
        await hass.async_block_till_done()
        return result["result"]

    async def preview(text=TEXT, checked=False, *, compare=False):
        form = await options.async_init(entry.entry_id)
        assert form["step_id"] == "init", form
        assert form["description_placeholders"]["vouchers_url"] == VOUCHERS_URL
        return await options.async_configure(
            form["flow_id"],
            {"text": text, "include_completed": checked, "compare_only": compare},
        )

    async def todo(action, **data):
        result = await hass.services.async_call(
            "todo",
            action,
            {"entity_id": entity, **data},
            blocking=True,
            return_response=action == "get_items",
        )
        return result[entity]["items"] if result else None

    async def rows():
        return await todo("get_items")

    async def match():
        result = await hass.services.async_call(
            "citygross",
            "match_list",
            {"list_entity": entity, "config_entry_id": entry.entry_id},
            blocking=True,
            return_response=True,
        )
        expected = module.client.next_change(entry.runtime_data.catalog())
        assert datetime.fromisoformat(result["valid_until"]) == expected
        return result["matches"]

    try:
        component = await loader.async_get_integration(hass, "citygross")
        module = await component.async_get_component()
        flow = await component.async_get_platform("config_flow")
        with ExitStack() as stack:
            for target in (flow, module):
                stack.enter_context(patch.object(target, "async_create_clientsession"))
            stack.enter_context(
                patch.object(
                    flow, "fetch_stores", return_value={"1": "Store A", "2": "Store B"}
                )
            )
            allow_response = asyncio.Event()

            async def slow_store(*args):
                await allow_response.wait()
                raise module.CityGrossError("Simulated outage")

            fetch = stack.enter_context(
                patch.object(module, "fetch_offers", side_effect=slow_store)
            )
            entry = await asyncio.wait_for(create("1"), timeout=5)
            shopping = entry.runtime_data.shopping
            entity = shopping.entity_id
            assert hass.states.get(entity).state == "0"
            assert (await preview(compare=True))["reason"] == "offers_unavailable"
            await todo("add_item", item="Offline")
            await todo("remove_item", item="Offline")
            try:
                await match()
            except ServiceValidationError:
                pass
            else:
                raise AssertionError("Matches available before first response")
            allow_response.set()
            await asyncio.sleep(0)
            assert hass.states.async_all("sensor")[0].state == "unavailable"
            for language in ("sv", "en"):
                labels = await translation.async_get_translations(
                    hass, language, "options", {"citygross"}
                )
                assert (
                    "{skipped}"
                    in labels["component.citygross.options.step.confirm.description"]
                )
                description = labels[
                    "component.citygross.options.step.init.description"
                ]
                assert (
                    "]({vouchers_url})" in description and "https://" not in description
                )
                assert (
                    "{suggestions}"
                    in labels["component.citygross.options.abort.compared"]
                )
            try:
                await match()
            except ServiceValidationError:
                pass
            else:
                raise AssertionError("Offline store served a match")

            bad = await preview(TEXT + "\nhttps://example.org/private")
            assert bad["errors"] == {"text": "invalid_row"}
            assert bad["description_placeholders"]["line"] == "5"
            assert bad["description_placeholders"]["vouchers_url"] == VOUCHERS_URL
            assert "example.org" not in repr(bad)
            options.async_abort(bad["flow_id"])
            # Play Store 7.6.35, dedicated test list. No customer data.
            android = await preview(ANDROID_SHARE)
            assert android["step_id"] == "confirm"
            assert android["description_placeholders"]["count"] == "1"
            assert android["description_placeholders"]["skipped"] == "1"
            assert await rows() == []
            options.async_abort(android["flow_id"])
            android = await preview(ANDROID_SHARE, checked=True)
            assert android["description_placeholders"]["count"] == "2"
            await options.async_configure(android["flow_id"], {})
            imported = await rows()
            assert [(r["summary"], r["status"]) for r in imported] == [
                ("1 st Havregryn", "needs_action"),
                ("1 st Banan", "completed"),
            ]
            assert (await preview(ANDROID_SHARE, checked=True))[
                "reason"
            ] == "nothing_new"
            assert "100132321_ST" not in repr(imported)
            for item in imported:
                await todo("remove_item", item=item["uid"])
            print("PASS Android share, checked state and repeated import")
            form = await preview()
            assert form["step_id"] == "confirm"
            assert form["description_placeholders"] == {
                "count": "2",
                "skipped": "1",
                "store": "Store A",
            }
            assert "Tvål" not in repr(form)
            options.async_abort(form["flow_id"])
            assert await rows() == []
            stale = await preview()
            await todo("add_item", item="Test")
            assert (await options.async_configure(stale["flow_id"], {}))[
                "reason"
            ] == "changed"
            assert len(await rows()) == 1
            # HA creates full item snapshots for both partial service calls.
            # Hold the first save while the second caller prepares its change.
            original_save = shopping._storage.async_save
            saving, resume = asyncio.Event(), asyncio.Event()

            async def delay_save(data):
                saving.set()
                await resume.wait()
                await original_save(data)

            with patch.object(shopping._storage, "async_save", new=delay_save):
                rename = asyncio.create_task(
                    todo("update_item", item="Test", rename="Renamed")
                )
                await asyncio.wait_for(saving.wait(), 5)
                check = asyncio.create_task(
                    todo("update_item", item="Test", status="completed")
                )
                await asyncio.sleep(0)
                resume.set()
                await rename
                try:
                    await check
                except ServiceValidationError as err:
                    assert err.translation_key == "changed"
                else:
                    raise AssertionError("Stale edit silently overwritten")
            assert (await rows())[0]["summary"] == "Renamed"
            await todo("update_item", item="Renamed", rename="Test")
            await todo("remove_item", item="Test")
            with patch.object(
                shopping._storage._io,
                "_write",
                side_effect=WriteError("Simulated disk failure"),
            ) as write:
                failed = await preview()
                assert (await options.async_configure(failed["flow_id"], {}))[
                    "reason"
                ] == "save_failed"
                write.assert_called_once()
            assert await rows() == []

            form = await preview()
            assert (await options.async_configure(form["flow_id"], {}))[
                "type"
            ] == "create_entry"
            assert (await preview())["reason"] == "nothing_new"
            form = await preview(checked=True)
            assert form["description_placeholders"]["count"] == "1"
            await options.async_configure(form["flow_id"], {})
            assert not entry.options and dict(entry.data) == {"store": "1"}
            assert "Tvål" not in repr(hass.states.async_all())
            first, second, tea = await rows()
            assert first["uid"] != second["uid"]
            assert first["summary"] == second["summary"] == "2 st Tvål"
            assert tea["status"] == "completed"
            await todo("update_item", item=second["uid"], status="completed")
            assert (await preview())["reason"] == "nothing_new"
            await todo(
                "update_item", item=second["uid"], rename="Äpple", status="needs_action"
            )
            await shopping.async_move_todo_item(second["uid"])
            assert (await rows())[0]["summary"] == "Äpple"
            await todo("remove_item", item=first["uid"])
            await asyncio.gather(
                *(todo("add_item", item=f"Test {n}") for n in range(4))
            )
            before = await rows()
            assert len(before) == 6 and before[0]["uid"] == second["uid"]
            assert hass.states.get(entity).state == "5"
            assert await entries.async_reload(entry.entry_id)
            assert before == await rows()
            print(
                "PASS offline editing, import, conflict, failed write, duplicates, persistence"
            )

            coordinator = entry.runtime_data.offers
            assert coordinator.update_interval == timedelta(hours=1)
            fetch.side_effect = module.CampaignChange("Expired campaign")
            await coordinator.async_refresh()
            assert coordinator.update_interval == timedelta(minutes=15)
            assert hass.states.async_all("sensor")[0].state == "unavailable"
            assert await rows() == before
            fetch.side_effect = None
            fetch.return_value = {
                "offers": [
                    {
                        "name": "Äpple",
                        "member": True,
                        "price": "22,95 kr/kg",
                        "terms": "Max 2 kg [unsafe](https://example.org)",
                        "valid_to": "2099-12-01",
                        "expires_at": "2099-12-01T10:00:00+01:00",
                    }
                ],
                "leaflet": "https://online.flippingbook.com/view/123/",
                "date": "2099-12-01",
            }
            sensors = await component.async_get_platform("sensor")
            morning = datetime.fromisoformat("2099-12-01T08:00:00+01:00")
            expiry = morning + timedelta(hours=2)
            midnight = morning + timedelta(hours=16)
            priced = fetch.return_value
            with (
                patch.object(module.client, "_now", return_value=morning),
                patch.object(sensors, "async_track_point_in_utc_time") as clock,
            ):
                await coordinator.async_refresh()
            sensor = hass.states.async_all("sensor")[0]
            assert sensor.state == "1"
            assert sensor.attributes["member_offers"] == 1
            assert sensor.attributes["leaflet"] == priced["leaflet"]
            assert coordinator.update_interval == timedelta(hours=1)
            calls = fetch.call_count
            assert clock.call_args.args[2] == expiry
            with patch.object(module.client, "_now", return_value=expiry):
                clock.call_args.args[1](expiry)
                expired = hass.states.get(sensor.entity_id)
                assert expired.state == "unavailable"
                assert "leaflet" not in expired.attributes
                assert "member_offers" not in expired.attributes
                assert (await preview(compare=True))["reason"] == "offers_unavailable"
                try:
                    await match()
                except ServiceValidationError:
                    pass
                else:
                    raise AssertionError("Expired prices treated as an empty catalog")
            assert fetch.call_count == calls
            fetch.return_value = {**priced, "offers": []}
            with (
                patch.object(module.client, "_now", return_value=expiry),
                patch.object(sensors, "async_track_point_in_utc_time") as clock,
            ):
                await coordinator.async_refresh()
                assert hass.states.get(sensor.entity_id).state == "0"
                assert clock.call_args.args[2] == midnight
            calls = fetch.call_count
            with patch.object(module.client, "_now", return_value=midnight):
                clock.call_args.args[1](midnight)
                expired = hass.states.get(sensor.entity_id)
                assert expired.state == "unavailable"
                assert "leaflet" not in expired.attributes
                assert fetch.call_count == calls
            fetch.return_value = priced
            await coordinator.async_refresh()
            assert hass.states.get(sensor.entity_id).state == "1"
            print("PASS campaign gap, bounded retry, date checks and recovery")
            er.async_get(hass).async_update_entity(
                sensor.entity_id, disabled_by=er.RegistryEntryDisabler.USER
            )
            await hass.async_block_till_done()
            assert hass.states.get(sensor.entity_id) is None
            assert entry.runtime_data.offers._unsub_refresh is not None
            matches = await match()
            assert len(matches) == 5 and matches[0]["offers"][0]["name"] == "Äpple"
            shared = "✅ 1 st , Äpple (A)\n⬜ 2 kg , Äpple (B)\n⬜ 1 st , Privat (C)"
            calls = fetch.call_count
            result = await preview(shared, checked=True, compare=True)
            assert result["type"] == "abort" and result["reason"] == "compared"
            display = result["description_placeholders"]
            assert display["matched"] == "1" and display["open"] == "2"
            assert "2 · Äpple" in display["suggestions"]
            assert (
                "22,95 kr/kg" in display["suggestions"]
                and "PRIO" in display["suggestions"]
            )
            assert "https" not in repr(result) and "example.org" not in repr(result)
            assert "Privat" not in repr(result) and "(B)" not in repr(result)
            assert (await preview(TEXT, compare=True))["reason"] == "no_matches"
            assert fetch.call_count == calls and not entry.options
            assert await rows() == before and "Privat" not in repr(
                hass.states.async_all()
            )
            other = await create("2")
            assert other.runtime_data.shopping.todo_items == []
            assert before == await rows()
            mixed_text = "⬜ 1 st , Te (A3)\n✅ 1 st , Te (A3)"
            full = await preview(mixed_text, checked=True)
            assert full["description_placeholders"]["count"] == "1"
            options.async_abort(full["flow_id"])
            mixed = await preview(mixed_text)
            assert mixed.get("step_id") == "confirm", mixed
            assert mixed["description_placeholders"]["count"] == "1"
            await options.async_configure(mixed["flow_id"], {})
            tea_rows = [r for r in await rows() if r["summary"] == "1 st Te"]
            assert [r["status"] for r in tea_rows] == ["completed", "needs_action"]
            assert (await preview(mixed_text))["reason"] == "nothing_new"
            await todo("remove_item", item=tea_rows[1]["uid"])
            await todo("remove_completed_items")
            assert len(await rows()) == 5
            storage = Path(entry.runtime_data.shopping._storage.path)
            assert await hass.async_add_executor_job(storage.exists)
            er.async_get(hass).async_update_entity(
                entity, disabled_by=er.RegistryEntryDisabler.USER
            )
            await hass.async_block_till_done()
            assert entry.runtime_data.shopping is None
            assert (await preview(shared, compare=True))["reason"] == "compared"
            assert (await preview(shared))["reason"] == "unavailable"
            await entries.async_remove(entry.entry_id)
            await hass.async_block_till_done()
            assert not await hass.async_add_executor_job(storage.exists)
            assert other.runtime_data.shopping.todo_items == []
            print("PASS recovery, local matches, independent stores and removal")
    finally:
        await hass.async_stop(force=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        if len(sys.argv) > 1:
            with ZipFile(sys.argv[1]) as archive:
                archive.extractall(tmp)
        else:
            shutil.copytree(
                Path(__file__).resolve().parents[1] / "custom_components",
                Path(tmp) / "custom_components",
                ignore=shutil.ignore_patterns("__pycache__"),
            )
        asyncio.run(run(tmp))
