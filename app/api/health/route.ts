import { NextResponse } from "next/server";
import { getSolPrice } from "@/lib/coingecko";
import { getSolanaTokenMarkets } from "@/lib/coingecko";
import { getTokenAccounts, rpc, rpcUrl, TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from "@/lib/solana";

export const dynamic = "force-dynamic";

// Diagnostics without secrets: shows whether env vars are set and whether each upstream answers.
export async function GET(req: Request) {
  const raw = process.env.RPC_URL ?? "";
  let rpcHost: string | null = null;
  try {
    rpcHost = new URL(rpcUrl()).host;
  } catch {
    rpcHost = "invalid-url";
  }
  const env = {
    CG_API_KEY: (process.env.CG_API_KEY ?? "").length > 0,
    CG_API_PLAN: process.env.CG_API_PLAN ?? "(unset → demo)",
    CG_API_KEY_shape: (() => {
      const k = (process.env.CG_API_KEY ?? "").trim();
      return { length: k.length, startsWithCG: k.startsWith("CG-"), hasWhitespaceOrQuotes: /[\s"']/.test(process.env.CG_API_KEY ?? "") };
    })(),
    RPC_URL: raw.length > 0,
    RPC_URL_has_whitespace_or_quotes: /[\s"']/.test(raw),
    rpcHost,
  };
  const check = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      return "ok";
    } catch (e) {
      // Strip anything that looks like a key from messages.
      return String((e as Error).message).replace(/api[-_]?key=[^&\s]+/gi, "api-key=***");
    }
  };
  const probe = new URL(req.url).searchParams.get("owner") ?? "9LxFEpfCMRhXVvEHfqaFWA2GdDMXjXBYTtWM2FnhmdAx";
  const [coingecko, solanaBalance, solanaTokens, solanaTokens2022] = await Promise.all([
    check(() => getSolPrice()),
    check(() => rpc("getBalance", [probe])),
    check(() => rpc("getTokenAccountsByOwner", [probe, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed" }])),
    check(() => rpc("getTokenAccountsByOwner", [probe, { programId: TOKEN_2022_PROGRAM }, { encoding: "jsonParsed" }])),
  ]);
  const coingeckoOnchain = await check(() => getSolanaTokenMarkets(["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"]));
  let accounts = 0;
  let funded: string[] = [];
  const parseAccounts = await check(async () => {
    const a = await getTokenAccounts(probe);
    accounts = a.length;
    funded = a.filter((x) => x.amountRaw !== "0").map((x) => x.mint);
  });
  const markets = funded.length ? await check(() => getSolanaTokenMarkets(funded)) : "skipped";
  return NextResponse.json({ env, coingecko, coingeckoOnchain, solanaBalance, solanaTokens, solanaTokens2022, parseAccounts, accounts, fundedMints: funded.length, markets });
}
