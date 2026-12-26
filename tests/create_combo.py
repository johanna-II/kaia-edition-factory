"""Deterministic create-parameter covering arrays.

Full cartesian of every CLI level is tens of thousands of rows after
constraints, so the suite uses a 3-way covering array as the floor, a full
cartesian of the core kind/payment/media factors, and explicit boundaries.
"""

from __future__ import annotations

from dataclasses import dataclass
from itertools import combinations, product
from typing import Any, Iterable, Iterator

PRICE_MODES: dict[str, tuple[int, int, str | None]] = {
    "airdrop": (0, 0, None),
    "coin": (1, 0, None),
    "coin_high": (3, 0, None),
    "krw_auto": (0, 1000, None),
    "krw_mobile": (0, 1000, "mobile"),
    "krw_bank": (0, 1000, "bank"),
    "both": (2, 25000, None),
    "coinmobile": (1, 1000, "coinmobile"),
    "coinbank": (1, 1000, "coinbank"),
}

CLI_FACTORS: dict[str, tuple[Any, ...]] = {
    "edition": ("eth", "auction"),
    "price_mode": tuple(PRICE_MODES),
    "totalSupply": (1, 5, 20),
    "quantityPerUser": (1, 2, 10),
    "future": ("", "2027-06-15"),
    "title": ("", "Combo create"),
    "video": (False, True),
    "intalk": (False, True),
    "offline": (False, True),
    "accessCode": (None, 111111),
    "partnerID": (None, 19),
    "groupID": (None, 999),
    "authorId": (None, 201),
    "auctionStartPrice": (1, 5),
    "auctionMaxPrice": (100000, 50000),
}

WEB_FACTORS: dict[str, tuple[Any, ...]] = {
    "kind": ("eth", "auction"),
    "price_mode": tuple(PRICE_MODES),
    "totalSupply": (1, 5, 20),
    "quantityPerUser": (1, 2, 10),
    "title": ("Create test", "Combo create"),
    "video": (False, True),
    "intalk": (False, True),
    "offline": (False, True),
    "auctionStartPrice": (1, 5),
    "auctionMaxPrice": (100000, 50000),
}

CORE_CLI_FACTORS = ("edition", "price_mode", "video", "intalk", "offline")
CORE_WEB_FACTORS = ("kind", "price_mode", "video", "intalk", "offline")
_MISSING = object()


@dataclass(frozen=True)
class CreateCase:
    case_id: str
    surface: str
    values: dict[str, Any]


def cli_row_valid(row: dict[str, Any]) -> bool:
    if row["edition"] != "auction" and (
        row["auctionStartPrice"] != 1 or row["auctionMaxPrice"] != 100000
    ):
        return False
    if row["edition"] == "auction" and row["auctionMaxPrice"] < row["auctionStartPrice"]:
        return False
    return True


def web_row_valid(row: dict[str, Any]) -> bool:
    if row["kind"] != "auction" and (
        row["auctionStartPrice"] != 1 or row["auctionMaxPrice"] != 100000
    ):
        return False
    if row["kind"] == "auction" and row["auctionMaxPrice"] < row["auctionStartPrice"]:
        return False
    return True


def partial_feasible(assignment: dict[str, Any]) -> bool:
    if "edition" in assignment:
        kind = assignment["edition"]
    elif "kind" in assignment:
        kind = assignment["kind"]
    else:
        kind = None
    start = assignment.get("auctionStartPrice")
    maximum = assignment.get("auctionMaxPrice")
    custom_start = start is not None and start != 1
    custom_max = maximum is not None and maximum != 100000
    if kind not in (None, "auction") and (custom_start or custom_max):
        return False
    if start is not None and maximum is not None and maximum < start:
        return False
    return True


def _sort_key(item: tuple[tuple[str, Any], ...]) -> tuple[tuple[str, str], ...]:
    return tuple((name, repr(value)) for name, value in item)


def _row_key(row: dict[str, Any]) -> tuple[tuple[str, str], ...]:
    return tuple((name, repr(row[name])) for name in sorted(row))


def _canon(pairs: Iterable[tuple[str, Any]]) -> tuple[tuple[str, Any], ...]:
    return tuple(sorted(pairs, key=lambda item: item[0]))


def _row_tuples(row: dict[str, Any], strength: int) -> Iterator[tuple[tuple[str, Any], ...]]:
    names = tuple(row)
    for combo in combinations(names, strength):
        yield _canon((name, row[name]) for name in combo)


def required_tuples(
    factors: dict[str, tuple[Any, ...]],
    strength: int,
    is_valid,
) -> set[tuple[tuple[str, Any], ...]]:
    needed: set[tuple[tuple[str, Any], ...]] = set()
    names = tuple(factors)
    defaults = {name: levels[0] for name, levels in factors.items()}
    for combo in combinations(names, strength):
        for values in product(*(factors[name] for name in combo)):
            assignment = dict(zip(combo, values, strict=True))
            if not partial_feasible(assignment):
                continue
            filled = dict(defaults)
            filled.update(assignment)
            if not is_valid(filled):
                # Defaults can collide with auction-only constraints; try auction.
                kind_name = "edition" if "edition" in factors else "kind"
                filled[kind_name] = "auction"
                if "auctionStartPrice" in filled and filled["auctionMaxPrice"] < filled["auctionStartPrice"]:
                    filled["auctionMaxPrice"] = filled["auctionStartPrice"]
                    if filled["auctionMaxPrice"] not in factors["auctionMaxPrice"]:
                        filled["auctionMaxPrice"] = max(factors["auctionMaxPrice"])
            if is_valid(filled) or partial_feasible(assignment):
                needed.add(_canon((name, assignment[name]) for name in combo))
    return needed


def _complete_row(
    factors: dict[str, tuple[Any, ...]],
    partial: dict[str, Any],
    uncovered: set[tuple[tuple[str, Any], ...]],
    strength: int,
    is_valid,
) -> dict[str, Any] | None:
    row = dict(partial)
    for name, levels in factors.items():
        if name in row:
            continue
        chosen: Any = _MISSING
        best_gain = -1
        for value in levels:
            trial = dict(row)
            trial[name] = value
            if not partial_feasible(trial):
                continue
            gain = 0
            assigned = tuple(trial)
            if len(assigned) >= strength:
                for combo in combinations(assigned, strength):
                    item = _canon((key, trial[key]) for key in combo)
                    if item in uncovered:
                        gain += 1
            if gain > best_gain:
                best_gain = gain
                chosen = value
        if chosen is _MISSING:
            return None
        row[name] = chosen
    if not is_valid(row):
        return None
    return row


def covering_array(
    factors: dict[str, tuple[Any, ...]],
    strength: int,
    is_valid,
) -> list[dict[str, Any]]:
    uncovered = required_tuples(factors, strength, is_valid)
    rows: list[dict[str, Any]] = []
    seen: set[tuple[tuple[str, str], ...]] = set()
    guard = 0
    while uncovered and guard < 4000:
        guard += 1
        seed_tuple = sorted(uncovered, key=_sort_key)[0]
        seed = dict(seed_tuple)
        row = _complete_row(factors, seed, uncovered, strength, is_valid)
        if row is None:
            uncovered.remove(seed_tuple)
            continue
        key = _row_key(row)
        if key not in seen:
            rows.append(row)
            seen.add(key)
        covered_any = False
        for item in _row_tuples(row, strength):
            if item in uncovered:
                uncovered.discard(item)
                covered_any = True
        if not covered_any:
            uncovered.discard(seed_tuple)
    return rows


def cartesian_core(
    factors: dict[str, tuple[Any, ...]],
    core: tuple[str, ...],
    is_valid,
    fill: dict[str, Any],
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    names = core
    for values in product(*(factors[name] for name in names)):
        row = dict(fill)
        row.update(dict(zip(names, values, strict=True)))
        if is_valid(row):
            rows.append(row)
    return rows


def _cli_fill() -> dict[str, Any]:
    return {
        "edition": "eth",
        "price_mode": "airdrop",
        "totalSupply": 5,
        "quantityPerUser": 1,
        "future": "",
        "title": "",
        "video": False,
        "intalk": False,
        "offline": False,
        "accessCode": None,
        "partnerID": None,
        "groupID": None,
        "authorId": None,
        "auctionStartPrice": 1,
        "auctionMaxPrice": 100000,
    }


def _web_fill() -> dict[str, Any]:
    return {
        "kind": "eth",
        "price_mode": "airdrop",
        "totalSupply": 5,
        "quantityPerUser": 1,
        "title": "Create test",
        "video": False,
        "intalk": False,
        "offline": False,
        "auctionStartPrice": 1,
        "auctionMaxPrice": 100000,
    }


def boundary_cli_rows() -> list[dict[str, Any]]:
    base = _cli_fill()
    extras = [
        {**base, "title": "Combo create", "totalSupply": 1, "quantityPerUser": 1},
        {**base, "edition": "auction", "price_mode": "coin", "auctionStartPrice": 5, "auctionMaxPrice": 5},
        {**base, "edition": "auction", "price_mode": "krw_bank", "quantityPerUser": 10, "totalSupply": 20},
        {**base, "price_mode": "both", "accessCode": 111111, "partnerID": 19, "groupID": 999, "authorId": 201, "video": True, "intalk": True, "offline": True, "future": "2027-06-15", "title": "Combo create"},
        {**base, "totalSupply": 1, "quantityPerUser": 10},
        {**base, "price_mode": "coin_high", "totalSupply": 20, "quantityPerUser": 2},
        {**base, "edition": "auction", "price_mode": "airdrop", "video": True},
        {**base, "future": "2027-06-15", "title": ""},
    ]
    return extras


def boundary_web_rows() -> list[dict[str, Any]]:
    base = _web_fill()
    return [
        {**base, "totalSupply": 1, "quantityPerUser": 1, "title": "Combo create"},
        {**base, "kind": "auction", "price_mode": "coin", "auctionStartPrice": 5, "auctionMaxPrice": 5},
        {**base, "kind": "auction", "price_mode": "both", "video": True, "intalk": True, "offline": True, "totalSupply": 20, "quantityPerUser": 10},
        {**base, "price_mode": "coinmobile", "offline": True, "title": "Combo create"},
        {**base, "totalSupply": 1, "quantityPerUser": 10},
        {**base, "kind": "auction", "price_mode": "airdrop", "video": True},
    ]


def _dedupe(rows: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[tuple[tuple[str, Any], ...]] = set()
    unique: list[dict[str, Any]] = []
    for row in rows:
        key = _row_key(row)
        if key in seen:
            continue
        seen.add(key)
        unique.append(row)
    return unique


def generate_cli_cases() -> list[CreateCase]:
    rows = covering_array(CLI_FACTORS, 3, cli_row_valid)
    rows.extend(cartesian_core(CLI_FACTORS, CORE_CLI_FACTORS, cli_row_valid, _cli_fill()))
    rows.extend(boundary_cli_rows())
    unique = _dedupe(row for row in rows if cli_row_valid(row))
    return [
        CreateCase(case_id=f"cli-{index:04d}", surface="cli", values=row)
        for index, row in enumerate(unique, start=1)
    ]


def generate_web_cases() -> list[CreateCase]:
    rows = covering_array(WEB_FACTORS, 3, web_row_valid)
    rows.extend(cartesian_core(WEB_FACTORS, CORE_WEB_FACTORS, web_row_valid, _web_fill()))
    rows.extend(boundary_web_rows())
    unique = _dedupe(row for row in rows if web_row_valid(row))
    return [
        CreateCase(case_id=f"web-{index:04d}", surface="web", values=row)
        for index, row in enumerate(unique, start=1)
    ]


def uncovered_tuples(
    factors: dict[str, tuple[Any, ...]],
    rows: list[dict[str, Any]],
    strength: int,
    is_valid,
) -> set[tuple[tuple[str, Any], ...]]:
    needed = required_tuples(factors, strength, is_valid)
    covered: set[tuple[tuple[str, Any], ...]] = set()
    for row in rows:
        covered.update(_row_tuples(row, strength))
    return needed - covered


def expand_price_mode(mode: str) -> tuple[int, int, str | None]:
    return PRICE_MODES[mode]


def cli_params(row: dict[str, Any]) -> tuple[dict[str, Any], dict[str, bool]]:
    coin, krw, pay = expand_price_mode(str(row["price_mode"]))
    params: dict[str, Any] = {
        "edition": row["edition"],
        "totalSupply": row["totalSupply"],
        "quantityPerUser": row["quantityPerUser"],
        "coin": coin,
        "krw": krw,
    }
    if pay:
        params["pay"] = pay
    if row["future"]:
        params["future"] = row["future"]
    if row["title"]:
        params["title"] = row["title"]
    if row["accessCode"] is not None:
        params["accessCode"] = row["accessCode"]
    if row["partnerID"] is not None:
        params["partnerID"] = row["partnerID"]
    if row["groupID"] is not None:
        params["groupID"] = row["groupID"]
    if row["authorId"] is not None:
        params["id"] = row["authorId"]
    if row["edition"] == "auction":
        params["auctionStartPrice"] = row["auctionStartPrice"]
        params["auctionMaxPrice"] = row["auctionMaxPrice"]
    flags = {
        "video": bool(row["video"]),
        "intalk": bool(row["intalk"]),
        "offline": bool(row["offline"]),
    }
    return params, flags


def cli_argv(row: dict[str, Any]) -> list[str]:
    params, flags = cli_params(row)
    argv = ["create", "--mode", "mock", "-k"]
    for key, value in params.items():
        argv.append(f"{key}={value}")
    if flags["video"]:
        argv.append("-v")
    if flags["intalk"]:
        argv.append("-i")
    if flags["offline"]:
        argv.append("-o")
    return argv


def web_payload(row: dict[str, Any]) -> dict[str, Any]:
    coin, krw, pay = expand_price_mode(str(row["price_mode"]))
    return {
        "action": "create",
        "kind": row["kind"],
        "title": row["title"],
        "totalSupply": row["totalSupply"],
        "quantityPerUser": row["quantityPerUser"],
        "coin": coin,
        "krw": krw,
        "video": bool(row["video"]),
        "offline": bool(row["offline"]),
        "intalk": bool(row["intalk"]),
        "pay": pay or "",
        "auctionStartPrice": row["auctionStartPrice"] if row["kind"] == "auction" else 1,
        "auctionMaxPrice": row["auctionMaxPrice"] if row["kind"] == "auction" else 100000,
    }


NEGATIVE_CASES: list[dict[str, Any]] = [
    {"id": "btc", "params": {"edition": "btc"}, "match": "btc"},
    {"id": "sol", "params": {"edition": "sol"}, "match": "eth or auction"},
    {"id": "pay-card", "params": {"edition": "eth", "coin": 1, "krw": 1000, "pay": "card"}, "match": "pay must be"},
    {"id": "coinmobile-no-coin", "params": {"edition": "eth", "coin": 0, "krw": 1000, "pay": "coinmobile"}, "match": "KAIA price"},
    {"id": "coinbank-no-krw", "params": {"edition": "eth", "coin": 1, "krw": 0, "pay": "coinbank"}, "match": "KRW price"},
    {"id": "mobile-no-krw", "params": {"edition": "eth", "coin": 1, "krw": 0, "pay": "mobile"}, "match": "KRW price"},
    {"id": "bank-airdrop", "params": {"edition": "eth", "pay": "bank"}, "match": "KRW price"},
    {"id": "negative-coin", "params": {"edition": "eth", "coin": -1}, "match": "negative"},
    {"id": "negative-krw", "params": {"edition": "eth", "krw": -5}, "match": "negative"},
    {"id": "auction-inverted", "params": {"edition": "auction", "auctionStartPrice": 10, "auctionMaxPrice": 1}, "match": "auctionMaxPrice"},
    {"id": "auction-zero-start", "params": {"edition": "auction", "auctionStartPrice": 0, "auctionMaxPrice": 10}, "match": "positive"},
]
