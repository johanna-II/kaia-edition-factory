from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from create_combo import (
    CLI_FACTORS,
    cli_argv,
    cli_params,
    cli_row_valid,
    covering_array,
)

from edition.cli import main


def _cli_subset() -> list[dict[str, Any]]:
    rows = covering_array(CLI_FACTORS, 3, cli_row_valid)
    # Keep the CLI process suite smaller than the in-process create suite,
    # while still exercising argparse, metadata, mock create, and QR output.
    return rows


CLI_ROWS = _cli_subset()


@pytest.mark.integration
@pytest.mark.parametrize("row", CLI_ROWS, ids=[f"cli-proc-{index:03d}" for index in range(1, len(CLI_ROWS) + 1)])
def test_cli_create_combo(
    row: dict[str, Any],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.chdir(tmp_path)
    assert main(cli_argv(row)) == 0
    payload = json.loads(capsys.readouterr().out)
    params, flags = cli_params(row)
    meta = payload["metadata"]
    assert payload["mode"] == "mock"
    assert payload["editionId"] >= 1
    assert meta["edition"] == row["edition"]
    assert meta["fixedTotalSupply"] == row["totalSupply"]
    assert meta["quantityPerUser"] == row["quantityPerUser"]
    assert meta["fixedPriceCOIN"] == params["coin"]
    assert meta["fixedPriceWON"] == params["krw"]
    assert meta["isOffline"] == (1 if flags["offline"] else 0)
    assert meta["intalkOnly"] is flags["intalk"]
    if flags["video"]:
        assert "mainVideo" in meta
    if meta["airdrop"]:
        assert "qr" in payload
        assert Path(payload["qr"]["ios"]).exists()
        if flags["intalk"]:
            assert "intalk_only=true" in payload["claim"]["aos"]
    else:
        assert "qr" not in payload
