import type { Metadata } from "next";
import type { ReactNode } from "react";
import Providers from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wallet Health Check: Solana long-tail token risk",
  description: "See what your Solana wallet is really worth, spot illiquid long-tail tokens, and reclaim SOL from empty token accounts. Data by CoinGecko API.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
