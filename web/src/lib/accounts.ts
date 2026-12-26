export const KAIROS_CHAIN_ID = 1001;
export const MAINNET_CHAIN_ID = 8217;
export const PEB = 10n ** 18n;

export const MOCK_NFT = "0x00000000000000000000000000000000000000a1";
export const MOCK_DROP = "0x00000000000000000000000000000000000000a2";
export const MOCK_AUCTION = "0x00000000000000000000000000000000000000a3";
export const MOCK_OPERATOR = "0x00000000000000000000000000000000000000b1";
export const MOCK_BUYER = "0x00000000000000000000000000000000000000b2";
export const MOCK_BIDDER = "0x00000000000000000000000000000000000000b3";

export const MOCK_ACCOUNTS = [
  { id: "buyer", label: "Mock buyer", address: MOCK_BUYER },
  { id: "bidder", label: "Mock bidder", address: MOCK_BIDDER },
] as const;

export function normalizeAddress(value: string): string {
  const hex = value.trim().toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{40}$/.test(hex)) {
    throw new Error("address must be 20 bytes");
  }
  return `0x${hex}`;
}

export function isOperatorAddress(value: string): boolean {
  try {
    return normalizeAddress(value) === MOCK_OPERATOR;
  } catch {
    return false;
  }
}

export function shortAddress(value: string): string {
  const address = value.startsWith("0x") ? value : `0x${value}`;
  if (address.length < 12) {
    return address;
  }
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function kaiaToPeb(kaia: number): bigint {
  return BigInt(kaia) * PEB;
}

export function pebToKaia(peb: string | number | bigint): string {
  const value = typeof peb === "bigint" ? peb : BigInt(peb);
  const whole = value / PEB;
  const frac = value % PEB;
  if (frac === 0n) {
    return whole.toString();
  }
  return `${whole}.${frac.toString().padStart(18, "0").replace(/0+$/, "")}`;
}

export function hasHangul(text: string): boolean {
  return /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/.test(text);
}
