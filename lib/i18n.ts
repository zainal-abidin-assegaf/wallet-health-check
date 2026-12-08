import type { FlagCode, Level } from "./risk";

export type Lang = "en" | "id";

type Dict = {
  title: string;
  tagline: string;
  addrPlaceholder: string;
  scan: string;
  scanning: string;
  useWallet: string;
  orPaste: string;
  total: string;
  liquid: string;
  atRisk: string;
  atRiskNote: string;
  unknown: string;
  headline: (total: string, risk: string) => string;
  headlineClean: (total: string) => string;
  reclaimTitle: string;
  reclaimBody: (n: number, sol: string) => string;
  reclaimNone: string;
  reclaimBtn: string;
  reclaimConnect: string;
  reclaimNotOwner: string;
  reclaimWorking: (done: number, total: number) => string;
  reclaimDone: (n: number, sol: string) => string;
  reclaimSafety: string;
  token: string;
  amount: string;
  value: string;
  liquidity: string;
  vol24: string;
  change24: string;
  status: string;
  levels: Record<Level, string>;
  flags: Record<FlagCode, string>;
  errors: Record<string, string>;
  attribution: string;
  disclaimer: string;
  nativeSol: string;
  skipped: (n: number) => string;
};

const en: Dict = {
  title: "Wallet Health Check",
  tagline: "See what your Solana wallet is really worth, which long-tail tokens you may not be able to sell, and reclaim SOL locked in empty token accounts.",
  addrPlaceholder: "Paste any Solana wallet address",
  scan: "Check wallet",
  scanning: "Checking…",
  useWallet: "Check my connected wallet",
  orPaste: "or check any address (read-only)",
  total: "Value on paper",
  liquid: "Likely sellable",
  atRisk: "At risk",
  atRiskNote: "in tokens with thin, dead or crashing markets",
  unknown: "Not priced",
  headline: (t, r) => `Your wallet shows ${t}, but ${r} of it sits in tokens you may struggle to sell.`,
  headlineClean: (t) => `Your wallet holds ${t}, and none of it is flagged as hard to sell.`,
  reclaimTitle: "Reclaim locked SOL",
  reclaimBody: (n, sol) => `${n} empty token account${n === 1 ? "" : "s"} hold ${sol} SOL in rent. Closing them returns that SOL to you. Tokens are not touched.`,
  reclaimNone: "No empty token accounts to close. Nice and tidy.",
  reclaimBtn: "Close empty accounts & reclaim SOL",
  reclaimConnect: "Connect this wallet to reclaim the SOL.",
  reclaimNotOwner: "The connected wallet is not the scanned address. Connect the scanned wallet to reclaim.",
  reclaimWorking: (d, t) => `Waiting for signatures… ${d}/${t} transactions confirmed`,
  reclaimDone: (n, sol) => `Done: closed ${n} accounts and reclaimed about ${sol} SOL.`,
  reclaimSafety: "You review and sign every transaction in your wallet. This app never holds your keys and charges no fee.",
  token: "Token",
  amount: "Amount",
  value: "Value",
  liquidity: "DEX liquidity",
  vol24: "24h volume",
  change24: "24h",
  status: "Status",
  levels: { ok: "Healthy", watch: "Watch", risky: "Risky", unknown: "Unknown" },
  flags: {
    NOT_TRACKED: "No market found on CoinGecko. It may be a spam airdrop or have no trading pool.",
    NO_LIQUIDITY: "Under $1k of liquidity across all pools. Selling will likely fail or lose most of the value.",
    THIN_LIQUIDITY: "Under $25k of liquidity. Larger sells will move the price.",
    STALE: "No trades for over 7 days. The market may be dead.",
    LOW_VOLUME: "Under $500 traded in 24h.",
    CRASH: "Price fell 50% or more in 24h.",
    BONDING_CURVE: "Still on a launchpad bonding curve and not yet on a regular DEX.",
    EXIT_RISK: "Your position is 5%+ of all liquidity. Selling it would crash the price.",
  },
  errors: {
    invalid_address: "That does not look like a Solana address.",
    coingecko_error: "CoinGecko data is unavailable right now. Please try again in a minute.",
    rpc_error: "Could not read the wallet from Solana. Please try again.",
    network: "Network error. Please try again.",
  },
  attribution: "Data by CoinGecko API",
  disclaimer: "Not financial advice. Flags are heuristics based on market data and can be wrong.",
  nativeSol: "SOL (native)",
  skipped: (n) => `This wallet has a very large number of tokens. ${n} more were not checked, to stay within API limits.`,
};

const id: Dict = {
  ...en,
  title: "Cek Kesehatan Dompet",
  tagline: "Lihat nilai asli dompet Solana-mu, token long-tail mana yang mungkin sulit dijual, dan tarik kembali SOL yang terkunci di akun token kosong.",
  addrPlaceholder: "Tempel alamat dompet Solana apa saja",
  scan: "Cek dompet",
  scanning: "Mengecek…",
  useWallet: "Cek dompet yang terhubung",
  orPaste: "atau cek alamat apa saja (hanya baca)",
  total: "Nilai di atas kertas",
  liquid: "Kemungkinan bisa dijual",
  atRisk: "Berisiko",
  atRiskNote: "di token dengan pasar tipis, mati, atau anjlok",
  unknown: "Tanpa harga",
  headline: (t, r) => `Dompetmu tercatat ${t}, tapi ${r} di antaranya ada di token yang mungkin sulit dijual.`,
  headlineClean: (t) => `Dompetmu berisi ${t}, dan tidak ada yang ditandai sulit dijual.`,
  reclaimTitle: "Tarik kembali SOL yang terkunci",
  reclaimBody: (n, sol) => `${n} akun token kosong menyimpan ${sol} SOL sebagai biaya sewa. Menutupnya mengembalikan SOL itu ke kamu. Token tidak tersentuh.`,
  reclaimNone: "Tidak ada akun token kosong. Dompetmu sudah rapi.",
  reclaimBtn: "Tutup akun kosong & tarik SOL",
  reclaimConnect: "Hubungkan dompet ini untuk menarik SOL-nya.",
  reclaimNotOwner: "Dompet yang terhubung bukan alamat yang dicek. Hubungkan dompet yang sama untuk menarik SOL.",
  reclaimWorking: (d, t) => `Menunggu tanda tangan… ${d}/${t} transaksi terkonfirmasi`,
  reclaimDone: (n, sol) => `Selesai: ${n} akun ditutup, sekitar ${sol} SOL kembali.`,
  reclaimSafety: "Kamu memeriksa dan menandatangani setiap transaksi di dompetmu. Aplikasi ini tidak pernah memegang kuncimu dan tidak memungut biaya.",
  token: "Token",
  amount: "Jumlah",
  value: "Nilai",
  liquidity: "Likuiditas DEX",
  vol24: "Volume 24j",
  change24: "24j",
  status: "Status",
  levels: { ok: "Sehat", watch: "Waspada", risky: "Berisiko", unknown: "Tidak diketahui" },
  flags: {
    NOT_TRACKED: "Tidak ada pasar di CoinGecko. Bisa jadi airdrop spam atau tidak punya pool perdagangan.",
    NO_LIQUIDITY: "Likuiditas di bawah $1rb di semua pool. Menjual kemungkinan gagal atau kehilangan sebagian besar nilainya.",
    THIN_LIQUIDITY: "Likuiditas di bawah $25rb. Penjualan besar akan menggeser harga.",
    STALE: "Tidak ada transaksi lebih dari 7 hari. Pasarnya mungkin sudah mati.",
    LOW_VOLUME: "Volume di bawah $500 dalam 24 jam.",
    CRASH: "Harga turun 50% atau lebih dalam 24 jam.",
    BONDING_CURVE: "Masih di bonding curve launchpad, belum masuk DEX biasa.",
    EXIT_RISK: "Posisimu 5%+ dari seluruh likuiditas. Menjualnya akan menjatuhkan harga.",
  },
  errors: {
    invalid_address: "Itu bukan alamat Solana yang valid.",
    coingecko_error: "Data CoinGecko sedang tidak tersedia. Coba lagi sebentar lagi.",
    rpc_error: "Gagal membaca dompet dari Solana. Coba lagi.",
    network: "Gangguan jaringan. Coba lagi.",
  },
  attribution: "Data oleh CoinGecko API",
  disclaimer: "Bukan saran keuangan. Tanda risiko adalah perkiraan dari data pasar dan bisa keliru.",
  nativeSol: "SOL (asli)",
  skipped: (n) => `Dompet ini punya sangat banyak token. ${n} token lainnya tidak dicek agar tetap dalam batas API.`,
};

export const dicts: Record<Lang, Dict> = { en, id };
