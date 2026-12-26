from __future__ import annotations

import pytest


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption("--mode", action="store", default="mock", choices=["mock", "live"])


@pytest.fixture
def mode(request: pytest.FixtureRequest) -> str:
    return str(request.config.getoption("--mode"))
