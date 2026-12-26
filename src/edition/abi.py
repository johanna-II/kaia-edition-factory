"""Minimal ABI encoder/decoder for the factory contracts."""

from __future__ import annotations

from edition.keccak import selector


def _pad32(data: bytes) -> bytes:
    return data.rjust(32, b"\x00")


def encode_uint(value: int) -> bytes:
    if value < 0:
        raise ValueError("uint cannot be negative")
    return _pad32(value.to_bytes(32, "big"))


def encode_address(value: str) -> bytes:
    raw = bytes.fromhex(value.lower().removeprefix("0x"))
    if len(raw) != 20:
        raise ValueError("address must be 20 bytes")
    return _pad32(raw)


def encode_bool(value: bool) -> bytes:
    return encode_uint(1 if value else 0)


def encode_bytes32(value: bytes) -> bytes:
    if len(value) != 32:
        raise ValueError("bytes32 must be 32 bytes")
    return value


def encode_string(value: str) -> bytes:
    payload = value.encode("utf-8")
    padded = payload + (b"\x00" * ((32 - (len(payload) % 32)) % 32))
    return encode_uint(len(payload)) + padded


def encode_call(signature: str, args: list[tuple[str, object]]) -> str:
    """Encode a call. Dynamic strings are placed after the head."""
    head = b""
    tail = b""
    dynamic_slots: list[int] = []
    for index, (kind, value) in enumerate(args):
        if kind == "uint256" or kind == "uint64":
            head += encode_uint(int(str(value)))
        elif kind == "address":
            head += encode_address(str(value))
        elif kind == "bool":
            head += encode_bool(bool(value))
        elif kind == "bytes32":
            raw = value if isinstance(value, bytes) else bytes.fromhex(str(value).removeprefix("0x"))
            head += encode_bytes32(raw)
        elif kind == "string":
            dynamic_slots.append(index)
            head += b"\x00" * 32
        else:
            raise ValueError(f"unsupported ABI type {kind}")
    head_size = 32 * len(args)
    for index in dynamic_slots:
        offset = head_size + len(tail)
        start = index * 32
        head = head[:start] + encode_uint(offset) + head[start + 32 :]
        tail += encode_string(str(args[index][1]))
    return "0x" + (selector(signature) + head + tail).hex()


def decode_uint(data: str) -> int:
    raw = bytes.fromhex(data.removeprefix("0x") or "0")
    if not raw:
        return 0
    return int.from_bytes(raw[-32:], "big")


def decode_address(data: str) -> str:
    raw = bytes.fromhex(data.removeprefix("0x"))
    return "0x" + raw[-20:].hex()


def decode_string(data: str) -> str:
    raw = bytes.fromhex(data.removeprefix("0x"))
    if len(raw) < 64:
        return ""
    length = int.from_bytes(raw[32:64], "big")
    return raw[64 : 64 + length].decode("utf-8")
