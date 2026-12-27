import csv
import json
from pathlib import Path

import pytest
from PIL import Image

from edition.cli import main
from edition.exceptions import EditionError
from edition.generate import generate_test_data


@pytest.mark.unit
def test_generate_combined_test_data(tmp_path: Path) -> None:
    out = tmp_path / "data"
    assert main(["generate", "--out", str(out)]) == 0
    manifest = json.loads((out / "manifest.json").read_text(encoding="utf-8"))
    cases = manifest["cases"]
    assert manifest["count"] == len(cases) == 42
    combinations = {(c["distribution"], c["orientation"], c["resolution"]) for c in cases}
    assert len(combinations) == 42

    for case in cases:
        metadata = json.loads((out / case["metadata"]).read_text(encoding="utf-8"))
        with Image.open(out / case["image"]) as image:
            assert image.size == (case["width"], case["height"])
        assert metadata["mainImage"]["size"] == {
            "width": case["width"],
            "height": case["height"],
        }
        if case["orientation"] == "landscape":
            assert case["width"] > case["height"]
        elif case["orientation"] == "portrait":
            assert case["width"] < case["height"]
        else:
            assert case["width"] == case["height"]
        if case["distribution"] == "airdrop":
            assert metadata["airdrop"] is True
            assert metadata["quantityPerUser"] == 1
        if case["distribution"] == "bank":
            assert metadata["allowPaymentBankTransfer"] == 1
            assert metadata["allowPaymentCoin"] == 0
        if case["distribution"] == "kaia":
            assert metadata["allowPaymentCoin"] == 1

    with (out / "cases.csv").open(encoding="utf-8", newline="") as handle:
        assert len(list(csv.DictReader(handle))) == 42

    with pytest.raises(EditionError, match="not empty"):
        generate_test_data(out)
