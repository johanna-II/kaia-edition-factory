export const KAIROS_CHAIN_ID = 1001;
export const MAINNET_CHAIN_ID = 8217;

export function assertKairos(chainId: number): void {
  if (chainId === MAINNET_CHAIN_ID) {
    throw new Error("Kaia mainnet is blocked");
  }
  if (chainId !== KAIROS_CHAIN_ID) {
    throw new Error("wallet must be on Kairos (1001)");
  }
}

type Ethereumish = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

function provider(): Ethereumish | null {
  if (typeof window === "undefined") {
    return null;
  }
  const candidate = window as Window & { klaytn?: Ethereumish; ethereum?: Ethereumish };
  return candidate.klaytn ?? candidate.ethereum ?? null;
}

export async function connectWallet(): Promise<string> {
  const eth = provider();
  if (!eth) {
    throw new Error("Kaia Wallet or compatible wallet not found");
  }
  const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
  const chainHex = (await eth.request({ method: "eth_chainId" })) as string;
  assertKairos(Number.parseInt(chainHex, 16));
  return accounts[0];
}
