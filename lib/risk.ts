// Pure risk scoring for long-tail token holdings. No network access here, so it is unit-testable.

export type FlagCode =
  | "NOT_TRACKED"
  | "NO_LIQUIDITY"
  | "THIN_LIQUIDITY"
  | "STALE"
  | "LOW_VOLUME"
  | "CRASH"
  | "BONDING_CURVE"
  | "EXIT_RISK";

export type Level = "ok" | "watch" | "risky" | "unknown";

export interface TokenMarket {
  address: string;
  name: string | null;
  symbol: string | null;
  imageUrl: string | null;
  coingeckoCoinId: string | null;
  priceUsd: number | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  lastTradeTs: number | null; // unix seconds
  priceChange24hPct: number | null; // from the token's top pool
  onBondingCurve: boolean;
  topPoolDex: string | null;
}

export interface Assessment {
  level: Level;
  flags: FlagCode[];
  valueUsd: number | null;
  /** Share of the token's total DEX liquidity that this position represents (0..1+). */
  shareOfLiquidity: number | null;
}

export const THRESHOLDS = {
  noLiquidityUsd: 1_000,
  thinLiquidityUsd: 25_000,
  staleDays: 7,
  lowVolumeUsd: 500,
  crashPct: -50,
  exitRiskShare: 0.05,
};

const RISKY: FlagCode[] = ["NO_LIQUIDITY", "STALE", "CRASH", "EXIT_RISK"];
const WATCH: FlagCode[] = ["THIN_LIQUIDITY", "LOW_VOLUME", "BONDING_CURVE"];

export function assess(uiAmount: number, market: TokenMarket | undefined, nowSec: number): Assessment {
  if (!market || market.priceUsd === null) {
    return { level: "unknown", flags: ["NOT_TRACKED"], valueUsd: null, shareOfLiquidity: null };
  }
  const flags: FlagCode[] = [];
  const valueUsd = uiAmount * market.priceUsd;
  const reserve = market.reserveUsd;

  if (reserve !== null) {
    if (reserve < THRESHOLDS.noLiquidityUsd) flags.push("NO_LIQUIDITY");
    else if (reserve < THRESHOLDS.thinLiquidityUsd) flags.push("THIN_LIQUIDITY");
  }
  if (market.lastTradeTs !== null && nowSec - market.lastTradeTs > THRESHOLDS.staleDays * 86_400) {
    flags.push("STALE");
  }
  if (market.volume24hUsd !== null && market.volume24hUsd < THRESHOLDS.lowVolumeUsd) flags.push("LOW_VOLUME");
  if (market.priceChange24hPct !== null && market.priceChange24hPct <= THRESHOLDS.crashPct) flags.push("CRASH");
  if (market.onBondingCurve) flags.push("BONDING_CURVE");

  let shareOfLiquidity: number | null = null;
  if (reserve !== null && reserve > 0) {
    shareOfLiquidity = valueUsd / reserve;
    if (shareOfLiquidity >= THRESHOLDS.exitRiskShare && valueUsd >= 1) flags.push("EXIT_RISK");
  }

  const level: Level = flags.some((f) => RISKY.includes(f))
    ? "risky"
    : flags.some((f) => WATCH.includes(f))
      ? "watch"
      : "ok";
  return { level, flags, valueUsd, shareOfLiquidity };
}

export interface Summary {
  totalUsd: number;
  liquidUsd: number; // value in ok/watch tokens (+ native SOL)
  atRiskUsd: number; // value in risky tokens
  unknownCount: number;
}

export function summarize(
  items: { assessment: Assessment }[],
  nativeSolUsd: number,
): Summary {
  let liquidUsd = nativeSolUsd;
  let atRiskUsd = 0;
  let unknownCount = 0;
  for (const { assessment: a } of items) {
    if (a.level === "unknown") unknownCount++;
    if (a.valueUsd === null) continue;
    if (a.level === "risky") atRiskUsd += a.valueUsd;
    else liquidUsd += a.valueUsd;
  }
  return { totalUsd: liquidUsd + atRiskUsd, liquidUsd, atRiskUsd, unknownCount };
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Accepts unix seconds, unix milliseconds or an ISO date string. */
export function parseTs(v: unknown): number | null {
  const n = num(v);
  if (n !== null) return n > 1e12 ? Math.floor(n / 1000) : n;
  if (typeof v === "string") {
    const ms = Date.parse(v);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
  }
  return null;
}

/** Map a CoinGecko onchain `tokens/multi` response (with include=top_pools) to TokenMarket records. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseTokensMulti(json: any): TokenMarket[] {
  const pools = new Map<string, any>();
  for (const inc of json?.included ?? []) {
    if (inc?.type === "pool") pools.set(inc.id, inc);
  }
  const out: TokenMarket[] = [];
  for (const d of json?.data ?? []) {
    const a = d?.attributes ?? {};
    const topPoolId: string | undefined = d?.relationships?.top_pools?.data?.[0]?.id;
    const pool = topPoolId ? pools.get(topPoolId) : undefined;
    const lp = a.launchpad_details;
    out.push({
      address: a.address,
      name: a.name ?? null,
      symbol: a.symbol ?? null,
      imageUrl: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
      coingeckoCoinId: a.coingecko_coin_id ?? null,
      priceUsd: num(a.price_usd),
      reserveUsd: num(a.total_reserve_in_usd),
      volume24hUsd: num(a.volume_usd?.h24),
      lastTradeTs: parseTs(a.last_trade_timestamp),
      priceChange24hPct: num(pool?.attributes?.price_change_percentage?.h24),
      onBondingCurve: !!lp && lp.completed === false,
      topPoolDex: pool?.relationships?.dex?.data?.id ?? null,
    });
  }
  return out;
}
