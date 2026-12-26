"""Write local fixture images and a tiny placeholder clip."""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "fixtures" / "images"
VIDEO = ROOT / "fixtures" / "video"
META = ROOT / "fixtures" / "metadata"
WEB = ROOT / "web" / "public" / "fixtures"


def _paint(path: Path, size: tuple[int, int], color: tuple[int, int, int], label: str) -> None:
    image = Image.new("RGB", size, color)
    draw = ImageDraw.Draw(image)
    draw.rectangle((16, 16, size[0] - 16, size[1] - 16), outline=(255, 255, 255), width=4)
    draw.text((32, 32), label, fill=(255, 255, 255))
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG")


def _write_fallback_clip(path: Path) -> None:
    # Minimal ftyp box so a fixture still exists when ffmpeg is unavailable.
    path.write_bytes(
        b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
        b"\x00\x00\x00\x08free"
    )


def _write_video_clip(path: Path) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        if not path.exists() or path.stat().st_size < 64:
            _write_fallback_clip(path)
        print("ffmpeg unavailable; kept fallback clip")
        return "fallback"
    command = [
        ffmpeg,
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc=size=320x240:rate=12:duration=3",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-an",
        "-movflags",
        "+faststart",
        str(path),
    ]
    try:
        subprocess.run(command, check=True, capture_output=True)
    except (OSError, subprocess.CalledProcessError):
        if not path.exists() or path.stat().st_size < 64:
            _write_fallback_clip(path)
        print("ffmpeg failed; kept fallback clip")
        return "fallback"
    print(f"ffmpeg generated {path}")
    return "ffmpeg"


def main() -> None:
    _paint(IMAGES / "main.png", (640, 640), (32, 64, 120), "edition")
    _paint(IMAGES / "main-hires.png", (1280, 1280), (20, 40, 90), "edition-hires")
    VIDEO.mkdir(parents=True, exist_ok=True)
    _write_video_clip(VIDEO / "clip.mp4")
    META.mkdir(parents=True, exist_ok=True)
    static = {
        "bannerText": "Kaia edition fixture",
        "description": "Local fixture metadata. No third-party gallery keys.",
        "descriptionEn": "Local fixture metadata.",
        "backgroundColor": "#f1f1f1",
        "tags": "#kaia #edition",
        "tagsEn": "#kaia #edition",
        "auctionStartPrice": 1,
        "auctionMaxPrice": 100000,
        "status": 3,
    }
    image = {
        "mainImage": {
            "name": "main.png",
            "uri": "/fixtures/images/main.png",
            "size": {"width": 640, "height": 640},
        },
        "mainImageHiRes": {
            "name": "main-hires.png",
            "uri": "/fixtures/images/main-hires.png",
            "size": {"width": 1280, "height": 1280},
        },
        "bannerImage": {
            "name": "main-hires.png",
            "uri": "/fixtures/images/main-hires.png",
            "size": {"width": 1280, "height": 1280},
        },
    }
    video = {
        "mainVideo": {
            "name": "clip.mp4",
            "uri": "/fixtures/video/clip.mp4",
            "size": {"width": 320, "height": 240},
        },
        "mainVideoHiRes": {
            "name": "clip.mp4",
            "uri": "/fixtures/video/clip.mp4",
            "size": {"width": 320, "height": 240},
        },
    }
    (META / "static.json").write_text(json.dumps(static, indent=2), encoding="utf-8")
    (META / "image.json").write_text(json.dumps(image, indent=2), encoding="utf-8")
    (META / "video.json").write_text(json.dumps(video, indent=2), encoding="utf-8")
    for folder in (IMAGES, VIDEO, META):
        target = WEB / folder.name
        target.mkdir(parents=True, exist_ok=True)
        for item in folder.iterdir():
            (target / item.name).write_bytes(item.read_bytes())
    print("fixtures written")


if __name__ == "__main__":
    main()
