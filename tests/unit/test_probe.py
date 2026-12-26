from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from edition.cli import main
from edition.exceptions import MainnetBlockedError
from edition.probe import probe_kairos


@pytest.mark.unit
def test_probe_rejects_mainnet_url() -> None:
    with pytest.raises(MainnetBlockedError):
        probe_kairos("https://public-en.node.kaia.io")


@pytest.mark.unit
def test_probe_records_kairos_chain_id() -> None:
    fake = MagicMock()
    fake.call.side_effect = ["0x3e9", "0x10", "1001"]
    with patch("edition.probe.RpcClient", return_value=fake):
        report = probe_kairos("https://public-en-kairos.node.kaia.io")
    assert report["chainId"] == 1001
    assert report["blockNumber"] == 16
    assert report["result"] == "PASS"


@pytest.mark.unit
def test_cli_probe_mainnet_blocked() -> None:
    assert main(["probe", "--rpc-url", "https://public-en.node.kaia.io"]) == 1
