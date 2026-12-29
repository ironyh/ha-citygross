"""Create a reproducible manual-install ZIP from the integration alone."""

import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = ROOT / "custom_components" / "citygross"


def build() -> Path:
    manifest = json.loads((COMPONENT / "manifest.json").read_text(encoding="utf-8"))
    hacs = json.loads((ROOT / "hacs.json").read_text(encoding="utf-8"))
    if manifest["domain"] != COMPONENT.name or manifest["name"] != hacs["name"]:
        raise ValueError("Inconsistent component metadata")
    files = [
        *COMPONENT.glob("*.py"),
        COMPONENT / "account-panel.js",
        COMPONENT / "personal-offer.js",
        COMPONENT / "shopping-card.js",
        COMPONENT / "reader/citygross_reader.py",
        COMPONENT / "reader/citygross_loopback.py",
        COMPONENT / "reader/LICENSE",
        COMPONENT / "manifest.json",
        COMPONENT / "services.yaml",
        COMPONENT / "translations/en.json",
        COMPONENT / "translations/sv.json",
        COMPONENT / "brand/icon.png",
        COMPONENT / "brand/icon@2x.png",
    ]
    target = ROOT / "dist" / f"citygross-{manifest['version']}.zip"
    target.parent.mkdir(exist_ok=True)
    with ZipFile(target, "w") as archive:
        for path in sorted(files):
            info = ZipInfo(path.relative_to(ROOT).as_posix())
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)
    with ZipFile(target) as archive:
        if archive.testzip() is not None:
            raise ValueError("ZIP validation failed")
        for path in files:
            if archive.read(path.relative_to(ROOT).as_posix()) != path.read_bytes():
                raise ValueError(f"Archive differs from {path.name}")
    return target


if __name__ == "__main__":
    package = build()
    print(hashlib.sha256(package.read_bytes()).hexdigest(), package.name)
