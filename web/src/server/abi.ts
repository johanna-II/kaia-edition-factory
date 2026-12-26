import { keccak256, selector, toHex } from "./keccak";

function pad32(bytes: Uint8Array): Uint8Array {
  if (bytes.length > 32) {
    throw new Error("value longer than 32 bytes");
  }
  const out = new Uint8Array(32);
  out.set(bytes, 32 - bytes.length);
  return out;
}

function encodeUint(value: bigint | number): Uint8Array {
  const n = typeof value === "bigint" ? value : BigInt(value);
  if (n < 0n) {
    throw new Error("uint cannot be negative");
  }
  const hex = n.toString(16);
  const raw = hex.length % 2 === 0 ? hex : `0${hex}`;
  const bytes = Uint8Array.from(raw === "0" || raw === "" ? [0] : raw.match(/.{2}/g)!.map((part) => Number.parseInt(part, 16)));
  return pad32(bytes);
}

function encodeAddress(value: string): Uint8Array {
  const hex = value.toLowerCase().replace(/^0x/, "");
  if (hex.length !== 40) {
    throw new Error("address must be 20 bytes");
  }
  return pad32(Uint8Array.from(hex.match(/.{2}/g)!.map((part) => Number.parseInt(part, 16))));
}

function encodeString(value: string): Uint8Array {
  const payload = new TextEncoder().encode(value);
  const paddedLen = Math.ceil(payload.length / 32) * 32 || 32;
  const out = new Uint8Array(32 + paddedLen);
  out.set(encodeUint(payload.length), 0);
  out.set(payload, 32);
  return out;
}

function encodeBytes32(value: string): Uint8Array {
  const hex = value.replace(/^0x/, "");
  if (hex.length !== 64) {
    throw new Error("bytes32 must be 32 bytes");
  }
  return Uint8Array.from(hex.match(/.{2}/g)!.map((part) => Number.parseInt(part, 16)));
}

export type AbiArg = ["uint256" | "uint64", number | bigint] | ["address", string] | ["bool", boolean] | ["bytes32", string] | ["string", string];

export function encodeCall(signature: string, args: AbiArg[]): string {
  const heads: Uint8Array[] = [];
  const tails: Uint8Array[] = [];
  const dynamic: number[] = [];
  args.forEach((arg, index) => {
    const [kind, value] = arg;
    if (kind === "uint256" || kind === "uint64") {
      heads.push(encodeUint(value as number | bigint));
    } else if (kind === "address") {
      heads.push(encodeAddress(String(value)));
    } else if (kind === "bool") {
      heads.push(encodeUint(value ? 1 : 0));
    } else if (kind === "bytes32") {
      heads.push(encodeBytes32(String(value)));
    } else if (kind === "string") {
      dynamic.push(index);
      heads.push(new Uint8Array(32));
    } else {
      throw new Error(`unsupported ABI type ${kind}`);
    }
  });
  const headSize = 32 * args.length;
  let tailSize = 0;
  for (const index of dynamic) {
    const encoded = encodeString(String(args[index][1]));
    heads[index] = encodeUint(headSize + tailSize);
    tails.push(encoded);
    tailSize += encoded.length;
  }
  const sel = selector(signature);
  const body = new Uint8Array(4 + headSize + tailSize);
  body.set(Uint8Array.from(sel.match(/.{2}/g)!.map((part) => Number.parseInt(part, 16))), 0);
  let offset = 4;
  for (const head of heads) {
    body.set(head, offset);
    offset += 32;
  }
  for (const tail of tails) {
    body.set(tail, offset);
    offset += tail.length;
  }
  return `0x${toHex(body)}`;
}

export function decodeUint(data: string): bigint {
  const hex = data.replace(/^0x/, "") || "0";
  return BigInt(`0x${hex.slice(-64) || "0"}`);
}

export function decodeAddress(data: string): string {
  const hex = data.replace(/^0x/, "");
  return `0x${hex.slice(-40)}`;
}

export function paymentRef(orderId: string): string {
  return `0x${toHex(keccak256(new TextEncoder().encode(orderId)))}`;
}
