import "server-only";
const BASE = "https://api.paystack.co";
const headers = () => ({ Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" });
export const paystackEnabled = () => !!process.env.PAYSTACK_SECRET_KEY;

export async function paystackInit(p: { email: string; amount: number; reference: string; callbackUrl: string; currency: string }) {
  const r = await fetch(`${BASE}/transaction/initialize`, {
    method: "POST", headers: headers(),
    body: JSON.stringify({ email: p.email, amount: Math.round(p.amount * 100), currency: p.currency, reference: p.reference, callback_url: p.callbackUrl }),
  });
  const j = await r.json();
  if (!j.status) throw new Error(j.message || "Paystack initialisation failed");
  return j.data.authorization_url as string;
}

export async function paystackVerify(reference: string) {
  const r = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, { headers: headers(), cache: "no-store" });
  const j = await r.json();
  if (!j.status) return { state: "error" as const, raw: j };
  const d = j.data;
  const state = d.status === "success" ? ("success" as const) : ["failed", "abandoned", "reversed"].includes(d.status) ? ("failed" as const) : ("pending" as const);
  return { state, amount: Number(d.amount) / 100, currency: String(d.currency), providerRef: String(d.id), raw: d };
}

export async function paystackRefund(transactionRef: string) {
  const r = await fetch(`${BASE}/refund`, { method: "POST", headers: headers(), body: JSON.stringify({ transaction: transactionRef }) });
  const j = await r.json();
  if (!j.status) throw new Error(j.message || "Paystack refund failed");
  return String(j.data?.id ?? "");
}
