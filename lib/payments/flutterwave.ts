import "server-only";
const BASE = "https://api.flutterwave.com/v3";
const headers = () => ({ Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, "Content-Type": "application/json" });
export const flutterwaveEnabled = () => !!process.env.FLW_SECRET_KEY;

export async function flutterwaveInit(p: { email: string; name: string; amount: number; reference: string; redirectUrl: string; currency: string }) {
  const r = await fetch(`${BASE}/payments`, {
    method: "POST", headers: headers(),
    body: JSON.stringify({
      tx_ref: p.reference, amount: p.amount, currency: p.currency, redirect_url: p.redirectUrl,
      customer: { email: p.email, name: p.name }, customizations: { title: "TekSkool" },
    }),
  });
  const j = await r.json();
  if (j.status !== "success") throw new Error(j.message || "Flutterwave initialisation failed");
  return j.data.link as string;
}

export async function flutterwaveVerify(reference: string) {
  const r = await fetch(`${BASE}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`, { headers: headers(), cache: "no-store" });
  const j = await r.json();
  if (j.status !== "success" || !j.data) return { state: "pending" as const, raw: j };
  const d = j.data;
  const state = d.status === "successful" ? ("success" as const) : d.status === "failed" ? ("failed" as const) : ("pending" as const);
  return { state, amount: Number(d.amount), currency: String(d.currency), providerRef: String(d.id), raw: d };
}

export async function flutterwaveRefund(transactionId: string, amount: number) {
  const r = await fetch(`${BASE}/transactions/${transactionId}/refund`, { method: "POST", headers: headers(), body: JSON.stringify({ amount }) });
  const j = await r.json();
  if (j.status !== "success") throw new Error(j.message || "Flutterwave refund failed");
  return String(j.data?.id ?? "");
}
