import { describe, expect, it } from "vitest";
import { assess, parseTokensMulti, parseTs, summarize, type TokenMarket } from "@/lib/risk";
import { buildCloseTransactions, CLOSES_PER_TX } from "@/lib/reclaim";
import { Keypair } from "@solana/web3.js";

const NOW = 1_765_000_000;
const base: TokenMarket = {
  address: "Mint1", name: "Good", symbol: "GOOD", imageUrl: null, coingeckoCoinId: null,
  priceUsd: 1, reserveUsd: 1_000_000, volume24hUsd: 100_000, lastTradeTs: NOW - 60,
  priceChange24hPct: 2, onBondingCurve: false, topPoolDex: "raydium",
};

describe("assess", () => {
  it("marks a deep, active market healthy", () => {
    const a = assess(10, base, NOW);
    expect(a.level).toBe("ok");
    expect(a.flags).toEqual([]);
    expect(a.valueUsd).toBe(10);
  });
  it("unknown when CoinGecko has no price", () => {
    expect(assess(5, undefined, NOW)).toMatchObject({ level: "unknown", flags: ["NOT_TRACKED"], valueUsd: null });
    expect(assess(5, { ...base, priceUsd: null }, NOW).level).toBe("unknown");
  });
  it("flags thin liquidity and low volume as watch", () => {
    const a = assess(1, { ...base, reserveUsd: 10_000, volume24hUsd: 100 }, NOW);
    expect(a.level).toBe("watch");
    expect(a.flags).toEqual(["THIN_LIQUIDITY", "LOW_VOLUME"]);
  });
  it("flags no liquidity, stale and crash as risky", () => {
    const a = assess(1, { ...base, reserveUsd: 500, lastTradeTs: NOW - 8 * 86400, priceChange24hPct: -80 }, NOW);
    expect(a.level).toBe("risky");
    expect(a.flags).toEqual(expect.arrayContaining(["NO_LIQUIDITY", "STALE", "CRASH"]));
  });
  it("flags exit risk when the position is a big share of liquidity", () => {
    const a = assess(60_000, base, NOW);
    expect(a.flags).toContain("EXIT_RISK");
    expect(a.shareOfLiquidity).toBeCloseTo(0.06);
    expect(a.level).toBe("risky");
  });
  it("ignores exit risk on dust", () => {
    expect(assess(0.5, { ...base, reserveUsd: 2 }, NOW).flags).not.toContain("EXIT_RISK");
  });
  it("flags bonding curve tokens", () => {
    expect(assess(1, { ...base, onBondingCurve: true }, NOW)).toMatchObject({ level: "watch", flags: ["BONDING_CURVE"] });
  });
});

describe("summarize", () => {
  it("splits liquid and at-risk value and counts unknowns", () => {
    const s = summarize(
      [
        { assessment: assess(10, base, NOW) },
        { assessment: assess(1, { ...base, reserveUsd: 100 }, NOW) },
        { assessment: assess(1, undefined, NOW) },
      ],
      50,
    );
    expect(s).toEqual({ totalUsd: 61, liquidUsd: 60, atRiskUsd: 1, unknownCount: 1 });
  });
});

describe("parseTs", () => {
  it("handles seconds, ms, ISO and junk", () => {
    expect(parseTs("1765000000")).toBe(1765000000);
    expect(parseTs(1765000000123)).toBe(1765000000);
    expect(parseTs("2025-12-06T05:46:40Z")).toBe(1765000000);
    expect(parseTs(null)).toBeNull();
    expect(parseTs("nope")).toBeNull();
  });
});

describe("parseTokensMulti", () => {
  it("maps the documented tokens/multi shape with top pools", () => {
    const json = {
      data: [
        {
          id: "solana_MintA", type: "token",
          attributes: {
            address: "MintA", name: "Alpha", symbol: "ALP", decimals: 6, image_url: "missing.png",
            coingecko_coin_id: null, price_usd: "0.0123", total_reserve_in_usd: "4567.8",
            volume_usd: { h24: "321.5" }, last_trade_timestamp: "1765000000",
            launchpad_details: { graduation_percentage: 40, completed: false },
          },
          relationships: { top_pools: { data: [{ id: "solana_PoolA", type: "pool" }] } },
        },
        { id: "solana_MintB", type: "token", attributes: { address: "MintB", price_usd: null, volume_usd: {} }, relationships: {} },
      ],
      included: [
        {
          id: "solana_PoolA", type: "pool",
          attributes: { price_change_percentage: { h24: "-61.2" } },
          relationships: { dex: { data: { id: "pump-fun", type: "dex" } } },
        },
      ],
    };
    const [a, b] = parseTokensMulti(json);
    expect(a).toMatchObject({
      address: "MintA", symbol: "ALP", imageUrl: null, priceUsd: 0.0123, reserveUsd: 4567.8,
      volume24hUsd: 321.5, lastTradeTs: 1765000000, priceChange24hPct: -61.2, onBondingCurve: true, topPoolDex: "pump-fun",
    });
    expect(b.priceUsd).toBeNull();
    expect(parseTokensMulti({})).toEqual([]);
  });
});

describe("buildCloseTransactions", () => {
  it("batches close instructions and sends rent to the owner", () => {
    const owner = Keypair.generate().publicKey;
    const accounts = Array.from({ length: CLOSES_PER_TX + 3 }, () => Keypair.generate().publicKey.toBase58());
    const txs = buildCloseTransactions(owner, accounts, "11111111111111111111111111111111");
    expect(txs).toHaveLength(2);
    expect(txs[0].instructions).toHaveLength(CLOSES_PER_TX);
    expect(txs[1].instructions).toHaveLength(3);
    const ix = txs[0].instructions[0];
    expect(ix.keys[0].pubkey.toBase58()).toBe(accounts[0]);
    expect(ix.keys[1].pubkey.equals(owner)).toBe(true); // destination
    expect(ix.keys[2].pubkey.equals(owner)).toBe(true); // authority
    expect(ix.data[0]).toBe(9); // CloseAccount
    // must fit in a single packet once signed
    const size = txs[0].serializeMessage().length + 1 + 64;
    expect(size).toBeLessThan(1232);
  });
});
