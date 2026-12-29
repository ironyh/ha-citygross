"""Exercise admin boundaries and panel lifetime without a browser account."""

import asyncio
import unittest
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch
from zipfile import ZipFile

from aiohttp import web

from custom_components.citygross import account_panel as panel


class PanelTests(unittest.IsolatedAsyncioTestCase):
    async def test_reader_requires_admin_and_only_ships_source_and_license(self):
        hass = SimpleNamespace(async_add_executor_job=asyncio.to_thread)
        assets = panel.AccountPanel("0.4.0")
        view = panel.ReaderDownload(hass, assets)
        self.assertTrue(view.requires_auth)
        admin = {"hass_user": SimpleNamespace(is_admin=True)}
        with self.assertRaises(web.HTTPForbidden):
            await view.get({"hass_user": SimpleNamespace(is_admin=False)})
        with self.assertRaises(web.HTTPNotFound):
            await view.get(admin)
        assets.entries.add("first")
        response = await view.get(admin)
        self.assertEqual(response.content_type, "application/zip")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        with ZipFile(BytesIO(response.body)) as download:
            self.assertCountEqual(
                download.namelist(),
                ["citygross_reader.py", "citygross_loopback.py", "LICENSE"],
            )
            root = Path(__file__).resolve().parents[1]
            self.assertEqual((root / "LICENSE").read_bytes(), download.read("LICENSE"))
            for name in download.namelist():
                source = Path(panel.__file__).parent / "reader" / name
                self.assertEqual(source.read_bytes(), download.read(name))

    async def test_frontend_late_registration_and_multiple_stores(self):
        hass = SimpleNamespace(
            http=SimpleNamespace(
                async_register_static_paths=AsyncMock(), register_view=Mock()
            ),
            data={},
            bus=Mock(),
        )
        mgr = panel.AccountPanel("0.4.0")
        with (
            patch(
                "homeassistant.components.panel_custom.async_register_panel",
                new_callable=AsyncMock,
            ) as register,
            patch("homeassistant.components.frontend.async_remove_panel") as remove,
            patch("homeassistant.components.frontend.add_extra_js_url") as add_js,
            patch("homeassistant.components.frontend.remove_extra_js_url") as remove_js,
        ):
            await mgr.add(hass, "one")
            register.assert_not_awaited()
            add_js.assert_not_called()
            await mgr.setup_assets(hass, "frontend")
            await mgr.add(hass, "two")
            add_js.assert_called_once()
            url = add_js.call_args.args[1]
            self.assertTrue(url.startswith("/citygross-account/shopping-card.js?v="))
            paths = hass.http.async_register_static_paths.call_args.args[0]
            self.assertIn(url.split("?")[0], [p.url_path for p in paths])
            register.assert_awaited_once()
            self.assertIs(register.await_args.kwargs["require_admin"], True)
            self.assertEqual(
                register.await_args.kwargs["webcomponent_name"],
                "citygross-account-panel",
            )
            self.assertTrue(
                register.await_args.kwargs["module_url"].startswith(
                    "/citygross-account/"
                )
            )
            mgr.remove(hass, "one")
            remove.assert_not_called()
            remove_js.assert_not_called()
            mgr.remove(hass, "two")
            remove.assert_called_once_with(hass, "citygross-account")
            remove_js.assert_called_once_with(hass, url)
            await mgr.add(hass, "three")
            self.assertEqual(register.await_count, 2)
            self.assertEqual(add_js.call_count, 2)
            hass.http.async_register_static_paths.assert_awaited_once()
            hass.http.register_view.assert_called_once()
