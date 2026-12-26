import type { ActionResult, FactorySnapshot } from "./factoryTypes";
import type { SignerState } from "./signer";

export async function loadFactory(): Promise<FactorySnapshot> {
  const response = await fetch("/api/factory", { cache: "no-store" });
  const body = (await response.json()) as FactorySnapshot & { error?: string };
  if (!response.ok) {
    throw new Error(body.error || "factory unavailable");
  }
  return body;
}

export async function factoryAction(
  action: string,
  payload: Record<string, unknown>,
  signer?: SignerState,
): Promise<ActionResult & { snapshot?: FactorySnapshot; edition?: unknown; error?: string }> {
  const response = await fetch("/api/factory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action,
      ...payload,
      from: signer?.address,
      signerKind: signer?.kind,
    }),
  });
  const body = (await response.json()) as ActionResult & { snapshot?: FactorySnapshot; error?: string };
  if (!response.ok || body.error) {
    throw new Error(body.error || body.message || "action failed");
  }
  return body;
}
