import { NextResponse } from "next/server";
import crypto from "crypto";
import { verifyAndComplete } from "@/lib/payments";

export async function POST(req: Request) {
  const hash = req.headers.get("verif-hash") || "";
  const secret = process.env.FLW_SECRET_HASH || "";
  const a = Buffer.from(hash), b = Buffer.from(secret);
  if (!secret || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return NextResponse.json({ error: "bad signature" }, { status: 401 });
  const event = await req.json();
  const ref = event?.data?.tx_ref;
  if (ref) {
    try { await verifyAndComplete("flutterwave", ref); } catch { return NextResponse.json({ error: "retry" }, { status: 500 }); }
  }
  return NextResponse.json({ ok: true });
}
