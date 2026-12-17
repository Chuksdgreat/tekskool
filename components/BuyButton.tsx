"use client";
import { useState } from "react";
import { ngn } from "@/lib/format";

export default function BuyButton({ courseId, price, providers, loggedIn }: { courseId: string; price: number; providers: string[]; loggedIn: boolean }) {
  const [code, setCode] = useState("");
  const [provider, setProvider] = useState(providers[0] || "paystack");
  const [quote, setQuote] = useState<{ amount: number; discount: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const shown = quote ? quote.amount : price;

  async function post(url: string, body: any) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status, data: await r.json() };
  }
  async function apply() {
    if (!loggedIn) return (window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`);
    const r = await post("/api/coupon", { courseId, code });
    if (r.data.error) { setQuote(null); setMsg(r.data.error); } else { setQuote(r.data); setMsg(`Coupon applied. You save ${ngn(r.data.discount)}.`); }
  }
  async function buy() {
    if (!loggedIn) return (window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`);
    setBusy(true); setMsg("");
    const r = await post("/api/checkout", { courseId, code: quote ? code : "", provider });
    if (r.data.redirect) window.location.href = r.data.redirect;
    else { setMsg(r.data.error || "Something went wrong"); setBusy(false); }
  }
  return (
    <div className="stack">
      {shown !== price && <div className="small muted">Price after coupon: <b>{ngn(shown)}</b></div>}
      {price > 0 && (
        <div className="inline-form">
          <div className="grow"><label htmlFor="coupon" className="small">Coupon code</label><input id="coupon" value={code} onChange={(e) => setCode(e.target.value)} /></div>
          <button type="button" className="btn ghost sm" onClick={apply} disabled={!code}>Apply</button>
        </div>
      )}
      {price > 0 && providers.length > 1 && (
        <div><label htmlFor="prov" className="small">Pay with</label>
          <select id="prov" value={provider} onChange={(e) => setProvider(e.target.value)}>
            {providers.map((p) => <option key={p} value={p}>{p === "paystack" ? "Paystack (card, bank, transfer)" : "Flutterwave"}</option>)}
          </select></div>
      )}
      {price > 0 && providers.length === 0 && <div className="notice err">Payments are not configured yet.</div>}
      <button className="btn block" onClick={buy} disabled={busy || (price > 0 && providers.length === 0)}>
        {busy ? "Please wait..." : shown === 0 ? "Enrol for free" : `Buy now for ${ngn(shown)}`}
      </button>
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}
