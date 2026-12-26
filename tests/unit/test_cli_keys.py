from __future__ import annotations

import pytest

from edition.cli import main
from edition.keys import operator_key


@pytest.mark.unit
def test_cli_demo(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["demo", "--mode", "mock"]) == 0
    assert "RESULT: PASS" in capsys.readouterr().out


@pytest.mark.unit
def test_cli_create_airdrop(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["create", "--mode", "mock", "-k", "edition=eth", "totalSupply=2", "title=cli"]) == 0
    out = capsys.readouterr().out
    assert "editionId" in out
    assert "claim" in out


@pytest.mark.unit
def test_cli_create_rejects_unknown_mode() -> None:
    with pytest.raises(SystemExit):
        main(["demo", "--mode", "prod"])


@pytest.mark.unit
def test_operator_key_from_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KAIA_PRIVATE_KEY", "11" * 32)
    assert operator_key().startswith("0x")
    monkeypatch.setenv("KAIA_PRIVATE_KEY", "short")
    with pytest.raises(Exception):
        operator_key()
