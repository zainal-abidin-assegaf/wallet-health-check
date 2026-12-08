import "server-only";
import { parseTokensMulti, type TokenMarket } from "./risk";

// Server-only CoinGecko client. The API key never reaches the browser.
function config() {
  const plan = (process.env.CG_API_PLAN ?? "demo").toLowerCase() === "pro" ? "pro" : "demo";
  const key = (process.env.CG_API_KEY ?? "").trim().replace(/^["']|["']$/g, "");
  const c =
    plan === "pro"
      ? { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key", key, batch: 50 }
      : { base: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key", key, batch: 30 };
  // Only for local end-to-end tests against a mock server.
  if (process.env.CG_BASE_URL_OVERRIDE) c.base = process.env.CG_BASE_URL_OVERRIDE;
  return c;
}

export class CoinGeckoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function cg(path: string): Promise<unknown> {
  const c = config();
  const headers: Record<string, string> = { accept: "application/json" };
  if (c.key) headers[c.header] = c.key;
  let res: Response;
  try {
    res = await fetch(`${c.base}${path}`, { headers, next: { revalidate: 30 } });
  } catch (e) {
    throw new CoinGeckoError(502, `CoinGecko unreachable: ${(e as Error).message}`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new CoinGeckoError(res.status, `CoinGecko ${res.status} on ${path.split("?")[0]}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

/** Onchain market data for Solana token mints, via /onchain/networks/solana/tokens/multi. */
export async function getSolanaTokenMarkets(mints: string[]): Promise<Map<string, TokenMarket>> {
  const { batch } = config();
  const out = new Map<string, TokenMarket>();
  const unique = [...new Set(mints)];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += batch) chunks.push(unique.slice(i, i + batch));
  // Sequential to stay inside the Demo plan's per-minute rate limit.
  for (const chunk of chunks) {
    const json = await cg(
      `/onchain/networks/solana/tokens/multi/${chunk.join(",")}?include=top_pools`,
    );
    for (const m of parseTokensMulti(json)) out.set(m.address, m);
  }
  return out;
}

/** SOL price in USD and IDR, via /simple/price. */
export async function getSolPrice(): Promise<{ usd: number; idr: number | null }> {
  const json = (await cg(`/simple/price?ids=solana&vs_currencies=usd,idr`)) as {
    solana?: { usd?: number; idr?: number };
  };
  const usd = json.solana?.usd;
  if (typeof usd !== "number") throw new CoinGeckoError(502, "CoinGecko returned no SOL price");
  return { usd, idr: json.solana?.idr ?? null };
}
