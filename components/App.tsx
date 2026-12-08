"use client";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { dicts, type Lang } from "@/lib/i18n";
import { buildCloseTransactions } from "@/lib/reclaim";
import type { ScanResult } from "@/lib/types";

type Currency = "usd" | "idr";

const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [currency, setCurrency] = useState<Currency>("usd");
  const [address, setAddress] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [reclaimMsg, setReclaimMsg] = useState<string | null>(null);
  const [reclaiming, setReclaiming] = useState(false);
  const t = dicts[lang];
  const { publicKey, signAllTransactions, signTransaction } = useWallet();
  const { connection } = useConnection();

  const idrPerUsd = result?.sol.priceIdr ? result.sol.priceIdr / result.sol.priceUsd : null;
  const money = useCallback(
    (usd: number | null | undefined, compact = false) => {
      if (usd === null || usd === undefined) return "–";
      const notation = compact ? ("compact" as const) : undefined;
      if (currency === "idr" && idrPerUsd) {
        return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: compact ? 1 : 0, notation }).format(usd * idrPerUsd);
      }
      const digits = compact ? 1 : usd !== 0 && Math.abs(usd) < 1 ? 4 : 2;
      return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: digits, notation }).format(usd);
    },
    [currency, idrPerUsd],
  );
  const amountFmt = (n: number) => new Intl.NumberFormat(lang === "id" ? "id-ID" : "en-US", { maximumSignificantDigits: 6 }).format(n);

  const scan = useCallback(async (owner: string) => {
    setLoading(true);
    setError(null);
    setErrorDetail(null);
    setReclaimMsg(null);
    try {
      const res = await fetch(`/api/scan?owner=${encodeURIComponent(owner)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "network");
        setErrorDetail(json.detail ?? null);
        setResult(null);
      } else {
        setResult(json);
        const url = new URL(window.location.href);
        url.searchParams.set("address", owner);
        window.history.replaceState(null, "", url);
      }
    } catch {
      setError("network");
    } finally {
      setLoading(false);
    }
  }, []);

  // Shareable links: ?address=<wallet>&lang=id
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("lang") === "id") setLang("id");
    const a = p.get("address");
    if (a) {
      setAddress(a);
      void scan(a);
    }
  }, [scan]);

  const isOwner = !!publicKey && !!result && publicKey.toBase58() === result.owner;

  const reclaim = async () => {
    if (!result || !publicKey || !isOwner) return;
    setReclaiming(true);
    setReclaimMsg(null);
    try {
      const { blockhash } = await connection.getLatestBlockhash("confirmed");
      const txs = buildCloseTransactions(publicKey, result.emptyAccounts.map((a) => a.account), blockhash);
      const signed = signAllTransactions
        ? await signAllTransactions(txs)
        : await (async () => {
            if (!signTransaction) throw new Error("Wallet cannot sign");
            const out = [];
            for (const tx of txs) out.push(await signTransaction(tx));
            return out;
          })();
      const sigs: string[] = [];
      for (const tx of signed) sigs.push(await connection.sendRawTransaction(tx.serialize(), { maxRetries: 3 }));
      let confirmed = 0;
      for (let i = 0; i < 40 && confirmed < sigs.length; i++) {
        setReclaimMsg(t.reclaimWorking(confirmed, sigs.length));
        await sleep(1500);
        const { value } = await connection.getSignatureStatuses(sigs);
        const failed = value.find((v) => v?.err);
        if (failed) throw new Error(JSON.stringify(failed.err));
        confirmed = value.filter((v) => v && (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized")).length;
      }
      setReclaimMsg(t.reclaimDone(result.emptyAccounts.length, (result.reclaimableLamports / 1e9).toFixed(4)));
      await sleep(1000);
      await scan(result.owner);
      setReclaimMsg(t.reclaimDone(result.emptyAccounts.length, (result.reclaimableLamports / 1e9).toFixed(4)));
    } catch (e) {
      setReclaimMsg(`⚠ ${(e as Error).message}`);
    } finally {
      setReclaiming(false);
    }
  };

  const s = result?.summary;
  const solUsd = result ? (result.sol.lamports / 1e9) * result.sol.priceUsd : 0;
  const riskShare = s && s.totalUsd > 0 ? s.atRiskUsd / s.totalUsd : 0;

  const counts = useMemo(() => {
    const c = { ok: 0, watch: 0, risky: 0, unknown: 0 };
    result?.holdings.forEach((h) => c[h.assessment.level]++);
    return c;
  }, [result]);

  return (
    <main>
      <header className="top">
        <div className="brand">🩺 {t.title}</div>
        <div className="controls">
          <button className="chip" onClick={() => setLang(lang === "en" ? "id" : "en")}>{lang === "en" ? "🇮🇩 ID" : "🇬🇧 EN"}</button>
          <button className="chip" onClick={() => setCurrency(currency === "usd" ? "idr" : "usd")}>{currency === "usd" ? "IDR" : "USD"}</button>
          <WalletMultiButton />
        </div>
      </header>

      <section className="hero">
        <h1>{t.title}</h1>
        <p className="tagline">{t.tagline}</p>
        {publicKey && (
          <button className="primary" disabled={loading} onClick={() => { setAddress(publicKey.toBase58()); void scan(publicKey.toBase58()); }}>
            {loading ? t.scanning : t.useWallet}
          </button>
        )}
        <p className="muted small">{t.orPaste}</p>
        <form className="search" onSubmit={(e) => { e.preventDefault(); if (address.trim()) void scan(address.trim()); }}>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t.addrPlaceholder} spellCheck={false} />
          <button className="primary" disabled={loading || !address.trim()}>{loading ? t.scanning : t.scan}</button>
        </form>
        {error && <p className="error">{t.errors[error] ?? error}</p>}
        {errorDetail && <p className="muted small">{errorDetail}</p>}
      </section>

      {result && s && (
        <>
          <section className="headline">
            <p>{s.atRiskUsd > 0.01 ? t.headline(money(s.totalUsd), money(s.atRiskUsd)) : t.headlineClean(money(s.totalUsd))}</p>
            <div className="bar" aria-hidden>
              <span className="bar-ok" style={{ width: `${(1 - riskShare) * 100}%` }} />
              <span className="bar-risk" style={{ width: `${riskShare * 100}%` }} />
            </div>
          </section>

          <section className="cards">
            <div className="card"><div className="label">{t.total}</div><div className="big">{money(s.totalUsd)}</div></div>
            <div className="card ok"><div className="label">{t.liquid}</div><div className="big">{money(s.liquidUsd)}</div></div>
            <div className="card risky"><div className="label">{t.atRisk}</div><div className="big">{money(s.atRiskUsd)}</div><div className="small muted">{t.atRiskNote}</div></div>
            <div className="card"><div className="label">{t.unknown}</div><div className="big">{s.unknownCount}</div><div className="small muted">{counts.ok} {t.levels.ok} · {counts.watch} {t.levels.watch} · {counts.risky} {t.levels.risky}</div></div>
          </section>

          <section className="reclaim card">
            <h2>♻️ {t.reclaimTitle}</h2>
            {result.emptyAccounts.length === 0 ? (
              <p>{t.reclaimNone}</p>
            ) : (
              <>
                <p>{t.reclaimBody(result.emptyAccounts.length, (result.reclaimableLamports / 1e9).toFixed(4))}{" "}
                  (≈ {money((result.reclaimableLamports / 1e9) * result.sol.priceUsd)})</p>
                {!publicKey ? <p className="muted">{t.reclaimConnect}</p>
                  : !isOwner ? <p className="muted">{t.reclaimNotOwner}</p>
                  : <button className="primary" disabled={reclaiming} onClick={reclaim}>{t.reclaimBtn}</button>}
                <p className="small muted">{t.reclaimSafety}</p>
              </>
            )}
            {reclaimMsg && <p className="notice">{reclaimMsg}</p>}
          </section>

          {result.skippedTokens > 0 && <p className="notice small">{t.skipped(result.skippedTokens)}</p>}
          <section className="table-wrap">
            <table>
              <thead>
                <tr><th>{t.token}</th><th className="r">{t.amount}</th><th className="r">{t.value}</th><th className="r">{t.liquidity}</th><th className="r">{t.vol24}</th><th className="r">{t.change24}</th><th>{t.status}</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td><div className="tok"><span className="sym">SOL</span><span className="muted small">{t.nativeSol}</span></div></td>
                  <td className="r">{amountFmt(result.sol.lamports / 1e9)}</td>
                  <td className="r">{money(solUsd)}</td><td className="r">–</td><td className="r">–</td><td className="r">–</td>
                  <td><span className="lvl ok">{t.levels.ok}</span></td>
                </tr>
                {result.holdings.map((h) => {
                  const m = h.market;
                  const ch = m?.priceChange24hPct;
                  return (
                    <tr key={h.account}>
                      <td>
                        <div className="tok">
                          {m?.imageUrl ? <img src={m.imageUrl} alt="" width={20} height={20} /> : <span className="ph" />}
                          <div>
                            <a className="sym" href={`https://www.geckoterminal.com/solana/tokens/${h.mint}`} target="_blank" rel="noreferrer">{m?.symbol ?? short(h.mint)}</a>
                            <div className="muted small">{m?.name ?? short(h.mint)}</div>
                          </div>
                        </div>
                      </td>
                      <td className="r">{amountFmt(h.uiAmount)}</td>
                      <td className="r">{money(h.assessment.valueUsd)}</td>
                      <td className="r">{money(m?.reserveUsd, true)}</td>
                      <td className="r">{money(m?.volume24hUsd, true)}</td>
                      <td className={`r ${ch != null && Math.abs(ch) >= 0.05 ? (ch < 0 ? "neg" : "pos") : ""}`}>{ch != null ? `${ch.toFixed(1)}%` : "–"}</td>
                      <td>
                        <span className={`lvl ${h.assessment.level}`}>{t.levels[h.assessment.level]}</span>
                        {h.assessment.flags.length > 0 && (
                          <ul className="flags">{h.assessment.flags.map((f) => <li key={f}>{t.flags[f]}</li>)}</ul>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <p className="small muted">{short(result.owner)} · {new Date(result.scannedAt * 1000).toLocaleString(lang === "id" ? "id-ID" : "en-US")}</p>
        </>
      )}

      <footer>
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="attr">{t.attribution}</a>
        <span className="muted small">{t.disclaimer}</span>
      </footer>
    </main>
  );
}
