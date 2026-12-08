import { NextResponse } from "next/server";
import { CoinGeckoError, getSolPrice, getSolanaTokenMarkets } from "@/lib/coingecko";
import { assess, summarize } from "@/lib/risk";
import { getSolBalance, getTokenAccounts, isAddress } from "@/lib/solana";
import type { Holding, ScanResult } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const owner = new URL(req.url).searchParams.get("owner")?.trim() ?? "";
  if (!isAddress(owner)) {
    return NextResponse.json({ error: "invalid_address" }, { status: 400 });
  }
  try {
    const [accounts, lamports, solPrice] = await Promise.all([
      getTokenAccounts(owner),
      getSolBalance(owner),
      getSolPrice(),
    ]);
    const allFunded = accounts.filter((a) => a.amountRaw !== "0");
    // Very large (spam-filled) wallets would blow through API rate limits, so cap how many tokens are priced.
    const maxTokens = Number(process.env.MAX_TOKENS ?? 300) || 300;
    const funded = allFunded.slice(0, maxTokens);
    const markets = funded.length ? await getSolanaTokenMarkets(funded.map((a) => a.mint)) : new Map();
    const now = Math.floor(Date.now() / 1000);

    const holdings: Holding[] = funded
      .map((a) => {
        const market = markets.get(a.mint) ?? null;
        return {
          account: a.pubkey,
          mint: a.mint,
          program: a.program,
          uiAmount: a.uiAmount,
          market,
          assessment: assess(a.uiAmount, market ?? undefined, now),
        };
      })
      .sort((x, y) => (y.assessment.valueUsd ?? -1) - (x.assessment.valueUsd ?? -1));

    const emptyAccounts = accounts
      .filter((a) => a.closable)
      .map((a) => ({ account: a.pubkey, mint: a.mint, lamports: a.lamports }));

    const solUsd = (lamports / 1e9) * solPrice.usd;
    const result: ScanResult = {
      owner,
      scannedAt: now,
      sol: { lamports, priceUsd: solPrice.usd, priceIdr: solPrice.idr },
      holdings,
      emptyAccounts,
      reclaimableLamports: emptyAccounts.reduce((s, a) => s + a.lamports, 0),
      summary: summarize(holdings, solUsd),
      skippedTokens: allFunded.length - funded.length,
    };
    return NextResponse.json(result);
  } catch (e) {
    const isCg = e instanceof CoinGeckoError;
    const status = isCg ? (e.status === 429 ? 429 : 502) : 502;
    console.error("[scan] failed:", e);
    const detail = String((e as Error).message).replace(/api[-_]?key=[^&\s]+/gi, "api-key=***").slice(0, 300);
    return NextResponse.json({ error: isCg ? "coingecko_error" : "rpc_error", detail }, { status });
  }
}
