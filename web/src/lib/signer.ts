"use client";

import { MOCK_BIDDER, MOCK_BUYER } from "./accounts";
import type { SignerKind } from "./factoryTypes";

const KEY = "kaia-signer";
const EVENT = "kaia-signer";

export interface SignerState {
  kind: SignerKind;
  address: string;
  label: string;
}

export const DEFAULT_SIGNER: SignerState = {
  kind: "mock-buyer",
  address: MOCK_BUYER,
  label: "Mock buyer",
};

let cachedRaw: string | null | undefined;
let cachedSigner: SignerState = DEFAULT_SIGNER;

export function readSigner(): SignerState {
  if (typeof window === "undefined") {
    return DEFAULT_SIGNER;
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) {
      return cachedSigner;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedSigner = DEFAULT_SIGNER;
      return cachedSigner;
    }
    const parsed = JSON.parse(raw) as SignerState;
    if (!parsed.address || !parsed.kind) {
      cachedSigner = DEFAULT_SIGNER;
      return cachedSigner;
    }
    cachedSigner = parsed;
    return cachedSigner;
  } catch {
    cachedRaw = undefined;
    cachedSigner = DEFAULT_SIGNER;
    return cachedSigner;
  }
}

export function writeSigner(next: SignerState): void {
  const raw = JSON.stringify(next);
  window.localStorage.setItem(KEY, raw);
  cachedRaw = raw;
  cachedSigner = next;
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeSigner(onStoreChange: () => void): () => void {
  window.addEventListener(EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function mockBuyer(): SignerState {
  return { kind: "mock-buyer", address: MOCK_BUYER, label: "Mock buyer" };
}

export function mockBidder(): SignerState {
  return { kind: "mock-bidder", address: MOCK_BIDDER, label: "Mock bidder" };
}
