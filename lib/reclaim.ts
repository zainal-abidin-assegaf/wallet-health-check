import { createCloseAccountInstruction, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PublicKey, Transaction } from "@solana/web3.js";

/** Max close instructions per transaction; keeps each tx well under the 1232-byte limit. */
export const CLOSES_PER_TX = 15;

/** Build unsigned transactions that close the given empty classic SPL token accounts, sending rent to the owner. */
export function buildCloseTransactions(
  owner: PublicKey,
  accounts: string[],
  recentBlockhash: string,
): Transaction[] {
  const txs: Transaction[] = [];
  for (let i = 0; i < accounts.length; i += CLOSES_PER_TX) {
    const tx = new Transaction({ feePayer: owner, recentBlockhash });
    for (const a of accounts.slice(i, i + CLOSES_PER_TX)) {
      tx.add(createCloseAccountInstruction(new PublicKey(a), owner, owner, [], TOKEN_PROGRAM_ID));
    }
    txs.push(tx);
  }
  return txs;
}
