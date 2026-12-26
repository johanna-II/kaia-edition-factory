"""Airdrop claim URLs and QR images. AOS omits the scheme."""

from __future__ import annotations

from pathlib import Path

import qrcode


def claim_urls(base_url: str, edition_id: int, intalk_only: bool = False) -> dict[str, str]:
    origin = base_url.rstrip("/")
    path = f"/claim/{edition_id}"
    if intalk_only:
        path += "?intalk_only=true"
    ios = f"{origin}{path}"
    aos = ios.removeprefix("https://").removeprefix("http://")
    return {"ios": ios, "aos": aos}


def write_qr_pair(urls: dict[str, str], edition_id: int, out_dir: Path) -> dict[str, str]:
    out_dir.mkdir(parents=True, exist_ok=True)
    written: dict[str, str] = {}
    for platform, url in urls.items():
        image = qrcode.make(url)
        path = out_dir / f"{platform}_QR_{edition_id}.png"
        image.save(path)
        written[platform] = str(path)
    return written
