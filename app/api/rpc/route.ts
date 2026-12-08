import { NextResponse } from "next/server";
import { rpcUrl } from "@/lib/solana";

// Minimal JSON-RPC proxy so the browser can send the user-signed close-account transactions
// without exposing the private RPC URL. Only the methods the client needs are allowed.
const ALLOWED = new Set([
  "getLatestBlockhash",
  "sendTransaction",
  "getSignatureStatuses",
  "getBlockHeight",
  "isBlockhashValid",
]);

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const calls = Array.isArray(body) ? body : [body];
  if (!calls.length || calls.some((c) => !c || !ALLOWED.has(c.method))) {
    return NextResponse.json({ error: "method_not_allowed" }, { status: 403 });
  }
  const res = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return new NextResponse(await res.text(), {
    status: res.status,
    headers: { "content-type": "application/json" },
  });
}
