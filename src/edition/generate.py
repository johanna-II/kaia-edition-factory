"""Generate reusable NFT edition test data locally, without a back office or chain."""

from __future__ import annotations

import csv
import json
from itertools import product
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw

from edition.exceptions import EditionError
from edition.metadata import build_metadata

DISTRIBUTIONS: dict[str, dict[str, Any]] = {
    "kaia": {"edition": "eth", "coin": 2},
    "bank": {"edition": "eth", "krw": 10000, "pay": "bank"},
    "mobile": {"edition": "eth", "krw": 10000, "pay": "mobile"},
    "kaia-bank": {"edition": "eth", "coin": 2, "krw": 10000, "pay": "coinbank"},
    "kaia-mobile": {"edition": "eth", "coin": 2, "krw": 10000, "pay": "coinmobile"},
    "airdrop": {"edition": "eth", "coin": 0, "krw": 0},
    "auction": {"edition": "auction", "coin": 1, "auctionStartPrice": 1, "auctionMaxPrice": 10},
}

DIMENSIONS: dict[tuple[str, str], tuple[int, int]] = {
    ("landscape", "standard"): (640, 360),
    ("landscape", "high"): (1280, 720),
    ("portrait", "standard"): (360, 640),
    ("portrait", "high"): (720, 1280),
    ("square", "standard"): (640, 640),
    ("square", "high"): (1280, 1280),
}

EXPECTED: dict[str, str] = {
    "kaia": "Purchase with the KAIA price mints one token; an incorrect payment is rejected.",
    "bank": "Minting is rejected while the simulated bank payment is pending and succeeds after payment.",
    "mobile": "Minting is rejected while the simulated mobile payment is pending and succeeds after payment.",
    "kaia-bank": "The edition accepts KAIA and bank payment; an unpaid KRW order cannot mint.",
    "kaia-mobile": "The edition accepts KAIA and mobile payment; an unpaid KRW order cannot mint.",
    "airdrop": "The first claim mints one token; a second claim by the same account is rejected.",
    "auction": "A valid bid is recorded, and settlement transfers the token to the winning bidder.",
}


def _write_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def generate_test_data(out: Path) -> dict[str, Any]:
    if out.exists() and (not out.is_dir() or any(out.iterdir())):
        raise EditionError(f"output path is not empty: {out}; choose a new directory")
    (out / "images").mkdir(parents=True, exist_ok=True)
    (out / "metadata").mkdir(parents=True, exist_ok=True)

    images: dict[tuple[str, str], dict[str, Any]] = {}
    colors = {
        "landscape": (36, 75, 90),
        "portrait": (112, 65, 100),
        "square": (65, 95, 55),
    }
    for (orientation, resolution), (width, height) in DIMENSIONS.items():
        name = f"{orientation}-{resolution}.png"
        canvas = Image.new("RGB", (width, height), colors[orientation])
        draw = ImageDraw.Draw(canvas)
        draw.rectangle((12, 12, width - 13, height - 13), outline=(255, 255, 255), width=4)
        draw.text((28, 28), f"{orientation} {width}x{height}", fill=(255, 255, 255))
        canvas.save(out / "images" / name, format="PNG")
        images[(orientation, resolution)] = {
            "name": name,
            "uri": f"images/{name}",
            "size": {"width": width, "height": height},
        }

    cases: list[dict[str, Any]] = []
    for distribution, (orientation, resolution) in product(DISTRIBUTIONS, DIMENSIONS):
        case_id = f"{distribution}-{orientation}-{resolution}"
        params = {
            **DISTRIBUTIONS[distribution],
            "title": case_id,
            "totalSupply": 5,
            "quantityPerUser": 1,
        }
        metadata = build_metadata(params, {})
        image = images[(orientation, resolution)]
        high = images[(orientation, "high")]
        metadata["mainImage"] = dict(image)
        metadata["mainImageHiRes"] = dict(high)
        metadata["bannerImage"] = dict(high)
        metadata_path = f"metadata/{case_id}.json"
        _write_json(out / metadata_path, metadata)
        cases.append(
            {
                "id": case_id,
                "distribution": distribution,
                "orientation": orientation,
                "resolution": resolution,
                "width": image["size"]["width"],
                "height": image["size"]["height"],
                "quantityPerUser": 1,
                "metadata": metadata_path,
                "image": image["uri"],
                "expected": EXPECTED[distribution],
            }
        )

    manifest = {"mode": "offline", "count": len(cases), "cases": cases}
    _write_json(out / "manifest.json", manifest)
    with (out / "cases.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(cases[0]))
        writer.writeheader()
        writer.writerows(cases)
    return manifest
