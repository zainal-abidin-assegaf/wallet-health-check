# 🩺 Wallet Health Check

**See what your Solana wallet is really worth.** Most wallets show a "paper" balance that includes long-tail tokens nobody can actually buy from you: dead memecoins, spam airdrops, tokens with $300 of liquidity. Wallet Health Check:

1. **Values every token** in a wallet with CoinGecko onchain market data.
2. **Flags long-tail tokens you may not be able to sell**, in plain language (EN / Bahasa Indonesia): no or thin liquidity, no trades in 7+ days, a 24h crash, still on a launchpad bonding curve, or a position so large relative to liquidity that selling would crash the price.
3. **Splits your balance** into *likely sellable* and *at risk*.
4. **Reclaims SOL** locked as rent in empty token accounts (~0.002 SOL each). You sign one transaction in your wallet and the SOL comes back to you. No fees, and the app never holds your keys.

Anyone can check any address read-only (great for judges). Connect a wallet (Phantom, Solflare, Backpack… via Wallet Standard) to reclaim SOL. Prices can be shown in **USD or IDR**.

> Built for the CoinGecko API × Superteam **Long Tail** hackathon (Consumer track), Dec 2026. All code was written from 1 Dec 2026 onward.

Live demo: https://wallet-health-check-two.vercel.app

![Summary: value on paper vs likely sellable vs at risk](docs/screenshot-summary.png)

![Token table with risk flags](docs/screenshot-tokens.png)

## Who it's for

Everyday Solana users, especially newer users in emerging markets like Indonesia, whose wallets fill up with airdropped and memecoin tokens. They want one honest answer: *how much of this can I actually turn into money, and what should I clean up?*

## How CoinGecko API is used

All market data comes from the CoinGecko API, and it drives every number and flag in the app. It is called **only from the server** (`lib/coingecko.ts`), so the API key never reaches the browser.

| Endpoint | Used for |
| --- | --- |
| `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Batched (30 per call on Demo, 50 on paid plans) price, total DEX reserve (liquidity), 24h volume, last trade time, launchpad / bonding-curve status, and the top pool's 24h price change for every token in the wallet |
| `GET /simple/price?ids=solana&vs_currencies=usd,idr` | Native SOL value, and the USD→IDR conversion for the IDR display |

The risk model (`lib/risk.ts`, unit-tested) turns that data into flags:

| Flag | Rule | Level |
| --- | --- | --- |
| No liquidity | total reserve < $1,000 | Risky |
| Market dead | last trade > 7 days ago | Risky |
| Crash | top pool 24h change ≤ −50% | Risky |
| Exit risk | position ≥ 5% of total reserve | Risky |
| Thin liquidity | total reserve < $25,000 | Watch |
| Low volume | 24h volume < $500 | Watch |
| Bonding curve | `launchpad_details.completed = false` | Watch |
| Not tracked | no CoinGecko onchain price | Unknown |

"Data by CoinGecko API" attribution is shown on every screen with data.

## How Solana is used

- **Onchain reads:** `getTokenAccountsByOwner` (SPL Token and Token-2022) and `getBalance` read the wallet's real holdings.
- **Wallet connection:** `@solana/wallet-adapter` with Wallet Standard discovery.
- **User-signed transactions:** the reclaim feature builds SPL Token `CloseAccount` instructions (15 per transaction) for empty accounts the owner may close, with rent sent back to the owner. The user signs in their wallet and the app sends the transaction through a small allow-listed RPC proxy (`/api/rpc`), so a private RPC URL stays secret.
- Token-2022 empty accounts are not closed in v1, because withheld transfer fees can block closing.

## Run it locally

Requirements: Node.js 20+.

```bash
git clone <this repo>
cd wallet-health-check
npm install
cp .env.example .env.local   # then fill in your own keys
npm run dev                  # http://localhost:3000
```

`.env.local`:

| Variable | Description |
| --- | --- |
| `CG_API_KEY` | Your CoinGecko API key (free Demo key works) |
| `CG_API_PLAN` | `demo` for a Demo key, `pro` for Analyst/Lite/Pro keys |
| `MAX_TOKENS` | Optional, default 300. Max token holdings priced per scan (protects API rate limits on spam-filled wallets) |
| `RPC_URL` | Solana mainnet RPC URL. A free Helius/QuickNode/Triton URL is strongly recommended, because the public endpoint is rate limited |

Try it: open `http://localhost:3000/?address=<any wallet>` (add `&lang=id` for Bahasa Indonesia).

```bash
npm test          # unit tests for risk scoring, CoinGecko parsing, tx building
npm run build     # production build
```

## Deploy (Vercel)

1. Import the GitHub repo in Vercel (framework: Next.js, no settings to change).
2. Add `CG_API_KEY`, `CG_API_PLAN` and `RPC_URL` under **Settings → Environment Variables**.
3. Deploy.

## Project structure

```
app/api/scan/route.ts   wallet scan: Solana RPC + CoinGecko → assessed holdings
app/api/rpc/route.ts    allow-listed RPC proxy for sending signed transactions
lib/coingecko.ts        server-only CoinGecko client
lib/solana.ts           server-only Solana RPC reads
lib/risk.ts             pure risk model + CoinGecko response parsing
lib/reclaim.ts          CloseAccount transaction builder
components/App.tsx      UI (EN/ID, USD/IDR)
tests/                  vitest unit tests
```

## Disclaimer

Not financial advice. Flags are heuristics from market data and can be wrong. Always review transactions in your wallet before signing.

## License

MIT
