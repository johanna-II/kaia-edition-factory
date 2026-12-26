"""Keccak-256 helper using eth-hash."""

from __future__ import annotations

from eth_hash.auto import keccak


def keccak256(data: bytes) -> bytes:
    return keccak(data)


def selector(signature: str) -> bytes:
    return keccak256(signature.encode("ascii"))[:4]
