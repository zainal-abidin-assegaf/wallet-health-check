import type { Assessment, Summary, TokenMarket } from "./risk";

export interface Holding {
  account: string;
  mint: string;
  program: "token" | "token-2022";
  uiAmount: number;
  market: TokenMarket | null;
  assessment: Assessment;
}

export interface EmptyAccount {
  account: string;
  mint: string;
  lamports: number;
}

export interface ScanResult {
  owner: string;
  scannedAt: number;
  sol: { lamports: number; priceUsd: number; priceIdr: number | null };
  holdings: Holding[];
  emptyAccounts: EmptyAccount[];
  reclaimableLamports: number;
  summary: Summary;
  /** Funded token accounts not priced because the wallet exceeded MAX_TOKENS. */
  skippedTokens: number;
}
