import { NextResponse } from "next/server";
import { detectBackend, rpcCall } from "@/server/rpcBridge";

export const dynamic = "force-dynamic";

const READ_METHODS = new Set([
  "eth_chainId",
  "net_version",
  "eth_blockNumber",
  "eth_gasPrice",
  "eth_estimateGas",
  "eth_getBalance",
  "eth_getTransactionCount",
  "eth_getCode",
  "eth_call",
  "eth_getTransactionReceipt",
]);

export async function GET() {
  return NextResponse.json({
    status: "ok",
    mode: "mock",
    backend: await detectBackend(),
    chainId: Number.parseInt(String(await rpcCall("eth_chainId")), 16),
  });
}

export async function POST(request: Request) {
  const payload = (await request.json()) as { method?: string; params?: unknown[]; id?: number };
  const method = String(payload.method || "");
  if (method === "eth_sendRawTransaction") {
    return NextResponse.json(
      { jsonrpc: "2.0", id: payload.id ?? 1, error: { code: -32000, message: "raw transactions stay on the CLI" } },
      { status: 400 },
    );
  }
  if (!READ_METHODS.has(method)) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: payload.id ?? 1,
        error: { code: -32000, message: "browser mock-rpc is read-only; factory actions go through /api/factory" },
      },
      { status: 400 },
    );
  }
  try {
    const result = await rpcCall(method, payload.params || []);
    return NextResponse.json({ jsonrpc: "2.0", id: payload.id ?? 1, result });
  } catch (error) {
    return NextResponse.json({
      jsonrpc: "2.0",
      id: payload.id ?? 1,
      error: { code: -32000, message: error instanceof Error ? error.message : "rpc error" },
    });
  }
}
