export const ngn = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(n ?? 0));

export const date = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-";

export function duration(sec: number) {
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

export const lines = (v: FormDataEntryValue | null) =>
  String(v ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

export const effectivePrice = (c: { price_ngn: any; discount_price_ngn: any }) => {
  const p = Number(c.price_ngn), d = c.discount_price_ngn == null ? null : Number(c.discount_price_ngn);
  return d != null && d < p ? d : p;
};

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
