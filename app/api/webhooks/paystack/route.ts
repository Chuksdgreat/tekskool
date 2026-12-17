import { NextResponse } from "next/server";
import crypto from "crypto";
import { verifyAndComplete } from "@/lib/payments";

export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-paystack-signature") || "";
  const expected = crypto.createHmac("sha512", process.env.PAYSTACK_SECRET_KEY || "").update(raw).digest("hex");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return NextResponse.json({ error: "bad signature" }, { status: 401 });
  const event = JSON.parse(raw);
  if (event.event === "charge.success" && event.data?.reference) {
    try { await verifyAndComplete("paystack", event.data.reference); } catch { return NextResponse.json({ error: "retry" }, { status: 500 }); }
  }
  return NextResponse.json({ ok: true });
}
