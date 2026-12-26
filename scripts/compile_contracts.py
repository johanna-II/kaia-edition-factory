"""Compile Solidity contracts into artifacts/."""

from __future__ import annotations

import json
from pathlib import Path

from solcx import compile_standard, install_solc, set_solc_version

ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = ROOT / "contracts"
OUT = ROOT / "artifacts"
SOLC = "0.8.24"


def main() -> None:
    install_solc(SOLC)
    set_solc_version(SOLC)
    sources = {
        path.name: {"content": path.read_text(encoding="utf-8")}
        for path in sorted(CONTRACTS.glob("*.sol"))
    }
    compiled = compile_standard(
        {
            "language": "Solidity",
            "sources": sources,
            "settings": {
                "optimizer": {"enabled": True, "runs": 200},
                "outputSelection": {"*": {"*": ["abi", "evm.bytecode.object"]}},
            },
        }
    )
    OUT.mkdir(parents=True, exist_ok=True)
    for file_name, contracts in compiled["contracts"].items():
        for name, payload in contracts.items():
            artifact = {
                "contractName": name,
                "abi": payload["abi"],
                "bytecode": "0x" + payload["evm"]["bytecode"]["object"],
            }
            (OUT / f"{name}.json").write_text(json.dumps(artifact, indent=2), encoding="utf-8")
            print(f"compiled {name}")


if __name__ == "__main__":
    main()
