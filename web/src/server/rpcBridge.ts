import { MOCK_RPC_URL } from "./rpcConfig";
import { getInProcessRpc } from "./mockChain";

export type RpcBackend = "python-8546" | "in-process";

type JsonRpc = { jsonrpc: "2.0"; id: number; method: string; params?: unknown[] };

let cachedBackend: { kind: RpcBackend; until: number } | null = null;

async function pythonHealthy(): Promise<boolean> {
  try {
    const response = await fetch(MOCK_RPC_URL, { method: "GET", cache: "no-store" });
    if (!response.ok) return false;
    const body = (await response.json()) as { mode?: string };
    return body.mode === "mock";
  } catch {
    return false;
  }
}

export async function detectBackend(): Promise<RpcBackend> {
  const now = Date.now();
  if (cachedBackend && cachedBackend.until > now) {
    return cachedBackend.kind;
  }
  const kind: RpcBackend = (await pythonHealthy()) ? "python-8546" : "in-process";
  cachedBackend = { kind, until: now + 3000 };
  return kind;
}

export async function rpcCall(method: string, params: unknown[] = []): Promise<unknown> {
  const backend = await detectBackend();
  const payload: JsonRpc = { jsonrpc: "2.0", id: 1, method, params };
  if (backend === "python-8546") {
    const response = await fetch(MOCK_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = (await response.json()) as { result?: unknown; error?: { message?: string } };
    if (body.error) {
      throw new Error(body.error.message || "rpc error");
    }
    return body.result;
  }
  const result = getInProcessRpc().handle(payload);
  if (result.error && typeof result.error === "object" && result.error && "message" in result.error) {
    throw new Error(String((result.error as { message: string }).message));
  }
  return result.result;
}

export function resetBackendCache(): void {
  cachedBackend = null;
}
