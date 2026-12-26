import type { EditionKind, PayMethod } from "@/lib/types";

const ALLOWED_PAY = new Set(["", "coinmobile", "coinbank", "mobile", "bank"]);

export type CreatePaymentFlags = {
  coinPay: boolean;
  offchainPay: boolean;
};

export function requireCreateKind(kind: string): EditionKind {
  const value = kind.trim().toLowerCase();
  if (value === "btc") {
    throw new Error("edition=btc is not supported");
  }
  if (value !== "eth" && value !== "auction") {
    throw new Error("edition must be eth or auction");
  }
  return value;
}

export function parseCreatePrice(coin: number, krw: number): { coin: number; krw: number } {
  if (!Number.isFinite(coin) || !Number.isFinite(krw)) {
    throw new Error("prices must be numbers");
  }
  if (coin < 0 || krw < 0) {
    throw new Error("prices cannot be negative");
  }
  return { coin, krw };
}

export function auctionCreateBounds(start: number, maximum: number): { start: number; maximum: number } {
  const startPrice = start || 1;
  const maxPrice = maximum || 100000;
  if (startPrice <= 0 || maxPrice <= 0) {
    throw new Error("auction prices must be positive");
  }
  if (maxPrice < startPrice) {
    throw new Error("auctionMaxPrice must be >= auctionStartPrice");
  }
  return { start: startPrice, maximum: maxPrice };
}

export function createPayFlags(
  method: string,
  coin: number,
  krw: number,
  kind: EditionKind,
): CreatePaymentFlags {
  const pay = (method || "").trim().toLowerCase();
  if (!ALLOWED_PAY.has(pay)) {
    throw new Error("pay must be coinmobile, coinbank, mobile, or bank");
  }
  if (!pay) {
    if (kind === "auction" || (coin === 0 && krw === 0)) {
      return { coinPay: false, offchainPay: false };
    }
    if (coin > 0 && krw === 0) {
      return { coinPay: true, offchainPay: false };
    }
    if (coin === 0 && krw > 0) {
      return { coinPay: false, offchainPay: true };
    }
    return { coinPay: true, offchainPay: true };
  }
  const coinPay = pay === "coinmobile" || pay === "coinbank";
  const offchainPay = pay === "coinmobile" || pay === "coinbank" || pay === "mobile" || pay === "bank";
  if (coinPay && coin <= 0) {
    throw new Error("coin payment requires a KAIA price");
  }
  if (offchainPay && krw <= 0) {
    throw new Error("bank or mobile payment requires a KRW price");
  }
  return { coinPay, offchainPay };
}

export function normalizePayMethod(method: string): PayMethod {
  const pay = (method || "").trim().toLowerCase();
  if (!ALLOWED_PAY.has(pay)) {
    throw new Error("pay must be coinmobile, coinbank, mobile, or bank");
  }
  return pay as PayMethod;
}
