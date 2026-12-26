from __future__ import annotations

import pytest
from create_combo import (
    CLI_FACTORS,
    CORE_CLI_FACTORS,
    CORE_WEB_FACTORS,
    PRICE_MODES,
    WEB_FACTORS,
    cli_row_valid,
    covering_array,
    generate_cli_cases,
    generate_web_cases,
    uncovered_tuples,
    web_row_valid,
)


@pytest.mark.unit
def test_cli_generator_is_deterministic_and_three_way() -> None:
    first = generate_cli_cases()
    second = generate_cli_cases()
    assert [case.values for case in first] == [case.values for case in second]
    assert len(first) == 264
    assert len(covering_array(CLI_FACTORS, 3, cli_row_valid)) == 114
    rows = [case.values for case in first]
    assert uncovered_tuples(CLI_FACTORS, rows, 2, cli_row_valid) == set()
    assert uncovered_tuples(CLI_FACTORS, rows, 3, cli_row_valid) == set()
    for name, levels in CLI_FACTORS.items():
        seen = {row[name] for row in rows}
        assert set(levels) <= seen


@pytest.mark.unit
def test_web_generator_is_deterministic_and_three_way() -> None:
    first = generate_web_cases()
    second = generate_web_cases()
    assert [case.values for case in first] == [case.values for case in second]
    assert len(first) == 241
    rows = [case.values for case in first]
    assert uncovered_tuples(WEB_FACTORS, rows, 2, web_row_valid) == set()
    assert uncovered_tuples(WEB_FACTORS, rows, 3, web_row_valid) == set()
    for name, levels in WEB_FACTORS.items():
        seen = {row[name] for row in rows}
        assert set(levels) <= seen


@pytest.mark.unit
def test_core_media_payment_cartesian_is_present() -> None:
    cli_rows = [case.values for case in generate_cli_cases()]
    web_rows = [case.values for case in generate_web_cases()]
    cli_core = {tuple(row[name] for name in CORE_CLI_FACTORS) for row in cli_rows}
    web_core = {tuple(row[name] for name in CORE_WEB_FACTORS) for row in web_rows}
    expected_cli = 2 * len(PRICE_MODES) * 2 * 2 * 2
    expected_web = 2 * len(PRICE_MODES) * 2 * 2 * 2
    assert len(cli_core) == expected_cli
    assert len(web_core) == expected_web
