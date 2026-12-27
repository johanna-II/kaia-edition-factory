"""Build the downloadable test-data sample served by the web UI."""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from edition.generate import generate_test_data  # noqa: E402


def main() -> None:
    target = ROOT / "web" / "public" / "test-data"
    target.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        out = Path(temp)
        manifest = generate_test_data(out)
        with zipfile.ZipFile(target / "kaia-test-data.zip", "w", zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(out.rglob("*")):
                if path.is_file():
                    archive.write(path, path.relative_to(out).as_posix())
        (target / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        for orientation in ("landscape", "portrait", "square"):
            name = f"{orientation}-standard.png"
            shutil.copyfile(out / "images" / name, target / name)
    print(f"wrote {manifest['count']} cases to web/public/test-data")


if __name__ == "__main__":
    main()
