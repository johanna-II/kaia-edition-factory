from __future__ import annotations

from pathlib import Path

import pytest

from edition.chain_guard import assert_allowed_chain
from edition.cli import main
from edition.exceptions import MainnetBlockedError, ValidationError
from edition.keys import mask_key_presence, operator_key

ROOT = Path(__file__).resolve().parents[2]
SKIP_DIRS = {".git", ".venv", "node_modules", ".next", "artifacts", "__pycache__"}


def _iter_files() -> list[Path]:
    files: list[Path] = []
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        files.append(path)
    return files


@pytest.mark.security
def test_mainnet_hard_block() -> None:
    with pytest.raises(MainnetBlockedError):
        assert_allowed_chain(8217)


@pytest.mark.security
def test_no_private_keys_in_tree() -> None:
    banned = ("BEGIN " + "PRIVATE KEY", "BEGIN EC " + "PRIVATE KEY")
    for path in _iter_files():
        if path.suffix.lower() in {".png", ".jpg", ".mp4", ".pyc"}:
            continue
        if path.name == "test_security.py":
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for token in banned:
            assert token not in text, path


@pytest.mark.security
def test_original_secrets_not_copied() -> None:
    banned = (
        "pixabay.com/api/?key=",
        "bitlyshortener",
        "Bearer <bearerToken>",
        "25876342-aa505c23cebd2518dd1680797",
        "qa.backoffice.admin.nftcreate.com",
    )
    for path in _iter_files():
        if path.suffix.lower() in {".png", ".jpg", ".mp4"}:
            continue
        if path.name == "test_security.py":
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for token in banned:
            assert token not in text, f"{token} in {path}"


@pytest.mark.security
def test_operator_key_required(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("KAIA_OPERATOR_KEY", raising=False)
    monkeypatch.delenv("KAIA_PRIVATE_KEY", raising=False)
    with pytest.raises(ValidationError):
        operator_key()
    assert "False" in mask_key_presence()


@pytest.mark.security
def test_live_smoke_skips_without_key(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    monkeypatch.delenv("KAIA_OPERATOR_KEY", raising=False)
    monkeypatch.delenv("KAIA_PRIVATE_KEY", raising=False)
    assert main(["live-smoke"]) == 0
    assert "SKIP" in capsys.readouterr().out


@pytest.mark.security
def test_cli_rejects_btc() -> None:
    assert main(["create", "-k", "edition=btc", "totalSupply=1"]) == 1


@pytest.mark.security
def test_web_has_no_operator_mint_route() -> None:
    web = ROOT / "web"
    if not web.exists():
        pytest.skip("web not written yet")
    for path in web.rglob("*"):
        if "node_modules" in path.parts or ".next" in path.parts:
            continue
        if path.suffix not in {".ts", ".tsx", ".js"}:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        assert "KAIA_PRIVATE_KEY" not in text
        assert "KAIA_OPERATOR_KEY" not in text
