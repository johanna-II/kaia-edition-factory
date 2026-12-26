from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from edition.live import run_kairos_smoke


@pytest.mark.unit
def test_run_kairos_smoke_uses_client(monkeypatch: pytest.MonkeyPatch, tmp_path) -> None:
    monkeypatch.setenv("KAIA_PRIVATE_KEY", "22" * 32)
    fake_client = MagicMock()
    fake_client.chain_id.return_value = 1001
    fake_client.create_edition.return_value = 1
    fake_client.claim.return_value = 9
    fake_client.owner_of.return_value = "0xabc"
    with patch("edition.live.ARTIFACTS", tmp_path):
        (tmp_path / "addresses.kairos.json").write_text("{}", encoding="utf-8")
        with patch("edition.live.EditionClient", return_value=fake_client):
            with patch("edition.live.Account.from_key") as from_key:
                from_key.return_value.address = "0xabc"
                report = run_kairos_smoke("https://public-en-kairos.node.kaia.io")
    assert report["result"] == "PASS"
    assert report["tokenId"] == 9
