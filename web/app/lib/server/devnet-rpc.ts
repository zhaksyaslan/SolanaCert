import "server-only";

export const OFFICIAL_DEVNET_RPC = "https://api.devnet.solana.com";

type RpcEnvelope<T> = {
  error?: { message?: string };
  result?: T;
};

const devnetChecks = new Map<string, Promise<void>>();

export function getDevnetRpcUrl() {
  return process.env.SOLANA_DEVNET_RPC_URL
    ?? process.env.NEXT_PUBLIC_SOLANA_RPC_URL
    ?? OFFICIAL_DEVNET_RPC;
}

export async function rpcRequest<T>(rpcUrl: string, method: string, params: readonly unknown[] = []) {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
    cache: "no-store",
  });

  if (!response.ok) throw new Error(`Devnet RPC returned HTTP ${response.status}.`);

  const envelope = await response.json() as RpcEnvelope<T>;
  if (envelope.error || !("result" in envelope)) {
    throw new Error(envelope.error?.message ?? "Devnet RPC request failed.");
  }
  return envelope.result as T;
}

export async function assertDevnetRpc(rpcUrl = getDevnetRpcUrl()) {
  if (rpcUrl === OFFICIAL_DEVNET_RPC) return;

  let check = devnetChecks.get(rpcUrl);
  if (!check) {
    check = Promise.all([
      rpcRequest<string>(rpcUrl, "getGenesisHash"),
      rpcRequest<string>(OFFICIAL_DEVNET_RPC, "getGenesisHash"),
    ]).then(([configuredGenesis, devnetGenesis]) => {
      if (configuredGenesis !== devnetGenesis) {
        throw new Error("Configured RPC is not connected to Solana Devnet.");
      }
    });
    devnetChecks.set(rpcUrl, check);
  }

  try {
    await check;
  } catch (error) {
    devnetChecks.delete(rpcUrl);
    throw error;
  }
}
