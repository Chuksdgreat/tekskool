import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { priceCourse } from "@/lib/pricing";
import { siteUrl } from "@/lib/format";
import { paystackInit, paystackEnabled } from "@/lib/payments/paystack";
import { flutterwaveInit, flutterwaveEnabled } from "@/lib/payments/flutterwave";

export async function POST(req: Request) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in to continue" }, { status: 401 });
  const { courseId, code, provider } = await req.json();

  const admin = createAdminClient();
  const [{ data: course }, { data: profile }] = await Promise.all([
    admin.from("courses").select("id, slug, title, instructor_id, price_ngn, discount_price_ngn, status").eq("id", courseId).single(),
    admin.from("profiles").select("email, full_name, is_suspended").eq("id", user.id).single(),
  ]);
  if (!course || course.status !== "published") return NextResponse.json({ error: "This course is not available" }, { status: 404 });
  if (!profile || profile.is_suspended) return NextResponse.json({ error: "Account unavailable" }, { status: 403 });
  if (course.instructor_id === user.id) return NextResponse.json({ error: "You cannot buy your own course" }, { status: 400 });

  const { data: owned } = await admin.from("enrolments").select("id").eq("user_id", user.id).eq("course_id", courseId).is("revoked_at", null).maybeSingle();
  if (owned) return NextResponse.json({ redirect: `/learn/${course.slug}` });

  const price = await priceCourse(admin, course, code);
  if (price.error) return NextResponse.json({ error: price.error }, { status: 400 });

  const free = price.amount === 0;
  const chosen = free ? "free" : provider === "flutterwave" ? "flutterwave" : "paystack";
  if (chosen === "paystack" && !paystackEnabled()) return NextResponse.json({ error: "Paystack is not configured" }, { status: 503 });
  if (chosen === "flutterwave" && !flutterwaveEnabled()) return NextResponse.json({ error: "Flutterwave is not configured" }, { status: 503 });

  // Reuse a recent identical pending order instead of creating duplicates.
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  let { data: order } = await admin.from("orders").select("*").eq("user_id", user.id).eq("course_id", courseId)
    .eq("status", "pending").eq("provider", chosen).eq("amount", price.amount).gte("created_at", since).limit(1).maybeSingle();
  if (!order) {
    const reference = `TSK-${crypto.randomBytes(9).toString("hex").toUpperCase()}`;
    const ins = await admin.from("orders").insert({
      user_id: user.id, course_id: courseId, coupon_id: price.coupon?.id ?? null, reference, list_price: price.list,
      discount_amount: price.discount, amount: price.amount, currency: "NGN", provider: chosen,
    }).select("*").single();
    if (ins.error) return NextResponse.json({ error: "Could not start checkout" }, { status: 500 });
    order = ins.data;
  }

  try {
    if (free) {
      const { data } = await admin.rpc("fn_complete_order", {
        p_reference: order!.reference, p_provider: "free", p_provider_ref: order!.reference, p_amount: 0, p_currency: "NGN", p_raw: null,
      });
      return NextResponse.json({ redirect: ["paid", "already_processed"].includes(String(data)) ? `/learn/${course.slug}` : `/courses/${course.slug}` });
    }
    const url = chosen === "paystack"
      ? await paystackInit({ email: profile.email, amount: price.amount, reference: order!.reference, currency: "NGN", callbackUrl: `${siteUrl()}/checkout/callback?provider=paystack` })
      : await flutterwaveInit({ email: profile.email, name: profile.full_name || profile.email, amount: price.amount, reference: order!.reference, currency: "NGN", redirectUrl: `${siteUrl()}/checkout/callback?provider=flutterwave` });
    return NextResponse.json({ redirect: url });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Payment provider error" }, { status: 502 });
  }
}
