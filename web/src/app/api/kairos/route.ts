import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const KAIROS_RPC = "https://public-en-kairos.node.kaia.io";
const MAINNET_CHAIN_ID = 8217;
const KAIROS_CHAIN_ID = 1001;

async function rpc(method: string): Promise<string> {
  const response = await fetch(KAIROS_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [] }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Kairos RPC HTTP ${response.status}`);
  }
  const body = (await response.json()) as { result?: string; error?: { message?: string } };
  if (body.error) {
    throw new Error(body.error.message || "Kairos RPC error");
  }
  return String(body.result || "");
}

export async function GET() {
  try {
    const chainHex = await rpc("eth_chainId");
    const chainId = Number.parseInt(chainHex, 16);
    if (chainId === MAINNET_CHAIN_ID) {
      return NextResponse.json({ error: "Kaia mainnet chain id 8217 is blocked" }, { status: 400 });
    }
    if (chainId !== KAIROS_CHAIN_ID) {
      return NextResponse.json({ error: `chain id ${chainId} is not Kairos (1001)` }, { status: 400 });
    }
    const blockHex = await rpc("eth_blockNumber");
    const netVersion = await rpc("net_version");
    return NextResponse.json({
      rpc: KAIROS_RPC,
      chainId,
      chainIdHex: chainHex,
      blockNumber: Number.parseInt(blockHex, 16),
      blockNumberHex: blockHex,
      netVersion,
      mainnetBlocked: MAINNET_CHAIN_ID,
      liveDeploy: "blocked-without-operator-key",
      result: "PASS",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Kairos probe failed" },
      { status: 502 },
    );
  }
}
