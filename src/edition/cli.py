"""CLI for mock demos, live Kairos actions, and metadata builds."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from edition.airdrop import claim_urls, write_qr_pair
from edition.chain_guard import assert_rpc_url
from edition.client import EditionClient
from edition.config import KAIROS_RPC_URL
from edition.demo import run_mock_demo
from edition.exceptions import EditionError
from edition.keys import mask_key_presence
from edition.metadata import build_metadata
from edition.redact import redact
from edition.rules import require_edition


class ParseKwargs(argparse.Action):
    def __call__(
        self,
        parser: argparse.ArgumentParser,
        namespace: argparse.Namespace,
        values: Any,
        option_string: str | None = None,
    ) -> None:
        parsed: dict[str, str] = {}
        for value in values:
            key, item = value.split("=", 1)
            parsed[key] = item
        setattr(namespace, self.dest, parsed)


def _print(data: Any) -> None:
    text = json.dumps(data, ensure_ascii=False, indent=2)
    print(redact(text))


def _add_mode(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--mode", choices=["mock", "live"], default="mock")
    parser.add_argument("--rpc-url", default=None)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="edition")
    _add_mode(parser)
    sub = parser.add_subparsers(dest="command", required=True)

    demo = sub.add_parser("demo", help="run mock end-to-end")
    _add_mode(demo)
    demo.add_argument("--base-url", default="http://127.0.0.1:3000")

    create = sub.add_parser("create", help="build metadata and create an edition")
    _add_mode(create)
    create.add_argument("-k", nargs="*", action=ParseKwargs, default={})
    create.add_argument("-v", action="store_true")
    create.add_argument("-i", action="store_true")
    create.add_argument("-o", action="store_true")

    generate = sub.add_parser(
        "generate", help="generate combined NFT test data and images offline"
    )
    generate.add_argument("--mode", choices=["mock"], default="mock")
    generate.add_argument("--out", type=Path, default=Path("test-data"))

    mock_server = sub.add_parser("mock-server", help="start mock JSON-RPC on :8546")
    _add_mode(mock_server)

    live = sub.add_parser("live-smoke", help="Kairos smoke; skips if no key")
    live.add_argument("--rpc-url", default=KAIROS_RPC_URL)

    probe = sub.add_parser("probe", help="read-only Kairos chain id; no key required")
    probe.add_argument("--rpc-url", default=KAIROS_RPC_URL)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.command == "demo":
            if args.mode != "mock":
                raise EditionError("demo is mock-only; live smoke is a separate command")
            report = run_mock_demo(args.base_url)
            _print(report)
            print("RESULT: PASS")
            return 0
        if args.command == "mock-server":
            from mock_chain.server import main as serve

            serve()
            return 0
        if args.command == "generate":
            from edition.generate import generate_test_data

            manifest = generate_test_data(args.out)
            _print(
                {
                    "count": manifest["count"],
                    "out": str(args.out),
                    "manifest": str(args.out / "manifest.json"),
                    "cases": str(args.out / "cases.csv"),
                }
            )
            return 0
        if args.command == "create":
            params = args.k or {}
            require_edition(params.get("edition"))
            meta = build_metadata(
                params, {"video": args.v, "intalk": args.i, "offline": args.o}
            )
            if args.mode == "live" and not args.rpc_url:
                args.rpc_url = KAIROS_RPC_URL
            client = EditionClient(mode=args.mode, rpc_url=args.rpc_url)
            edition_id = client.create_edition(meta, "/fixtures/metadata/edition.json")
            out: dict[str, Any] = {"editionId": edition_id, "metadata": meta, "mode": args.mode}
            if meta.get("airdrop"):
                urls = claim_urls("http://127.0.0.1:3000", edition_id, bool(args.i))
                out["qr"] = write_qr_pair(urls, edition_id, Path("QR"))
                out["claim"] = urls
            _print(out)
            return 0
        if args.command == "probe":
            from edition.probe import probe_kairos

            assert_rpc_url(args.rpc_url)
            _print(probe_kairos(args.rpc_url))
            return 0
        if args.command == "live-smoke":
            return _live_smoke(args.rpc_url)
    except EditionError as exc:
        print(redact(f"ERROR: {exc}"), file=sys.stderr)
        return 1
    return 1


def _live_smoke(rpc_url: str) -> int:
    import os

    assert_rpc_url(rpc_url)
    if not (os.environ.get("KAIA_PRIVATE_KEY") or os.environ.get("KAIA_OPERATOR_KEY")):
        print("SKIP: KAIA_PRIVATE_KEY is not set")
        return 0
    print(mask_key_presence())
    from edition.live import run_kairos_smoke

    report = run_kairos_smoke(rpc_url)
    _print(report)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
