import "server-only";

export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC9m6b5ZGkD1gJN3k";

export function rpcUrl(): string {
  // Tolerate copy-paste artefacts such as surrounding quotes or spaces.
  const v = (process.env.RPC_URL ?? "").trim().replace(/^["']|["']$/g, "");
  return v || "https://api.mainnet-beta.solana.com";
}

export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Solana RPC ${res.status} on ${method}: ${body.slice(0, 200)}`);
  }
  const json = await res.json();
  if (json.error) throw new Error(`Solana RPC error on ${method}: ${json.error.message}`);
  return json.result as T;
}

export interface TokenAccount {
  pubkey: string;
  mint: string;
  program: "token" | "token-2022";
  amountRaw: string;
  decimals: number;
  uiAmount: number;
  lamports: number;
  /** True when the owner can close it now: empty, initialized, classic Token program, owner may close. */
  closable: boolean;
}

interface ParsedAccount {
  pubkey: string;
  account: {
    lamports: number;
    data: {
      parsed: {
        info: {
          mint: string;
          owner: string;
          state: string;
          closeAuthority?: string;
          tokenAmount: { amount: string; decimals: number; uiAmountString: string };
        };
      };
    };
  };
}

export async function getTokenAccounts(owner: string): Promise<TokenAccount[]> {
  const programs: [string, TokenAccount["program"]][] = [
    [TOKEN_PROGRAM, "token"],
    [TOKEN_2022_PROGRAM, "token-2022"],
  ];
  const results = await Promise.all(
    programs.map(([programId]) =>
      rpc<{ value: ParsedAccount[] }>("getTokenAccountsByOwner", [
        owner,
        { programId },
        { encoding: "jsonParsed", commitment: "confirmed" },
      ]),
    ),
  );
  const out: TokenAccount[] = [];
  results.forEach((r, i) => {
    const program = programs[i][1];
    for (const a of r.value) {
      const info = a.account.data.parsed.info;
      const empty = info.tokenAmount.amount === "0";
      const ownerMayClose = !info.closeAuthority || info.closeAuthority === owner;
      out.push({
        pubkey: a.pubkey,
        mint: info.mint,
        program,
        amountRaw: info.tokenAmount.amount,
        decimals: info.tokenAmount.decimals,
        uiAmount: Number(info.tokenAmount.uiAmountString),
        lamports: a.account.lamports,
        // Token-2022 accounts can hold withheld transfer fees that block closing, so v1 only closes classic accounts.
        closable: empty && info.state === "initialized" && ownerMayClose && program === "token",
      });
    }
  });
  return out;
}

export async function getSolBalance(owner: string): Promise<number> {
  const r = await rpc<{ value: number }>("getBalance", [owner, { commitment: "confirmed" }]);
  return r.value;
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isAddress = (s: string) => BASE58.test(s);
