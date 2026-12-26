from __future__ import annotations

import time

import pytest

from edition.client import EditionClient
from edition.metadata import build_metadata


@pytest.mark.performance
def test_mock_bulk_five_under_two_seconds() -> None:
    client = EditionClient("mock")
    edition_id = client.create_edition(
        build_metadata({"edition": "eth", "totalSupply": 5}, {}),
        "/bulk.json",
    )
    start = time.perf_counter()
    for index in range(5):
        to = f"0x00000000000000000000000000000000000000d{index}"
        client.claim(edition_id, to)
    elapsed = time.perf_counter() - start
    assert elapsed < 2
    assert client.remaining(edition_id) == 0
