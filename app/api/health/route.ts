import { NextResponse } from "next/server";
import { getSolPrice } from "@/lib/coingecko";
import { rpc, rpcUrl, TOKEN_PROGRAM } from "@/lib/solana";

export const dynamic = "force-dynamic";

// Diagnostics without secrets: shows whether env vars are set and whether each upstream answers.
export async function GET() {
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
  const probe = "9LxFEpfCMRhXVvEHfqaFWA2GdDMXjXBYTtWM2FnhmdAx";
  const [coingecko, solanaBalance, solanaTokens] = await Promise.all([
    check(() => getSolPrice()),
    check(() => rpc("getBalance", [probe])),
    check(() => rpc("getTokenAccountsByOwner", [probe, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed" }])),
  ]);
  return NextResponse.json({ env, coingecko, solanaBalance, solanaTokens });
}
