"""Serve a public dashboard module and a separate admin-only reader panel."""

from dataclasses import dataclass, field
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from aiohttp import web
from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.http import HomeAssistantView
from homeassistant.util.hass_dict import HassKey

BASE = Path(__file__).parent
PANEL = "citygross-account"
MODULE = f"/{PANEL}/account-panel.js"
CARD = f"/{PANEL}/shopping-card.js"
PERSONAL = f"/{PANEL}/personal-offer.js"
READER_FILES = ("citygross_reader.py", "citygross_loopback.py", "LICENSE")


def _reader_zip() -> bytes:
    """Distribute the two source files and license without local runtime files."""
    stream = BytesIO()
    with ZipFile(stream, "w") as archive:
        for name in READER_FILES:
            archive.writestr(
                ZipInfo(name), (BASE / "reader" / name).read_bytes(), ZIP_DEFLATED
            )
    return stream.getvalue()


@dataclass(slots=True)
class AccountPanel:
    """Share one admin-only panel across stores, also when the UI starts late."""

    version: str
    entries: set[str] = field(default_factory=set)
    ready: bool = False
    registered: bool = False
    card_loaded: bool = False

    @property
    def card_url(self) -> str:
        """Invalidate the browser's module cache on upgrade."""
        return f"{CARD}?v={self.version}"

    async def setup_assets(self, hass: HomeAssistant, _domain: str) -> None:
        """Register static resources once, only on HA with a frontend."""
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(url, str(BASE / Path(url).name), False)
                for url in (CARD, MODULE, PERSONAL)
            ]
        )
        hass.http.register_view(ReaderDownload(hass, self))
        self.ready = True
        await self._register(hass)

    async def _register(self, hass: HomeAssistant) -> None:
        if self.ready and self.entries and not self.card_loaded:
            frontend.add_extra_js_url(hass, self.card_url)
            self.card_loaded = True
        if (
            not self.ready
            or not self.entries
            or self.registered
            or frontend.async_panel_exists(hass, PANEL)
        ):
            return
        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=PANEL,
            webcomponent_name="citygross-account-panel",
            sidebar_title="City Gross",
            sidebar_icon="mdi:basket-outline",
            module_url=f"{MODULE}?v={self.version}",
            require_admin=True,
        )
        self.registered = True

    async def add(self, hass: HomeAssistant, entry_id: str) -> None:
        """Attach one store."""
        self.entries.add(entry_id)
        await self._register(hass)

    @callback
    def remove(self, hass: HomeAssistant, entry_id: str) -> None:
        """Drop the sidebar entry with the last store."""
        self.entries.discard(entry_id)
        if not self.entries and self.card_loaded:
            frontend.remove_extra_js_url(hass, self.card_url)
            self.card_loaded = False
        if not self.entries and self.registered:
            frontend.async_remove_panel(hass, PANEL)
            self.registered = False


ACCOUNT_PANEL: HassKey[AccountPanel] = HassKey("citygross.account_panel")


class ReaderDownload(HomeAssistantView):
    """Provide an authenticated local helper download. No upload or account API."""

    url = f"/{PANEL}/reader.zip"
    name = "api:citygross:reader"

    def __init__(self, hass: HomeAssistant, panel: AccountPanel) -> None:
        self.hass = hass
        self.panel = panel

    async def get(self, request: web.Request) -> web.Response:
        """Build from a fixed allowlist in the installed component."""
        if not request["hass_user"].is_admin:
            raise web.HTTPForbidden
        if not self.panel.entries:
            raise web.HTTPNotFound
        data = await self.hass.async_add_executor_job(_reader_zip)
        return web.Response(
            body=data,
            content_type="application/zip",
            headers={
                "Cache-Control": "no-store",
                "Content-Disposition": 'attachment; filename="citygross-reader.zip"',
                "X-Content-Type-Options": "nosniff",
            },
        )
