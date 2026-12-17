"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { paystackRefund } from "@/lib/payments/paystack";
import { flutterwaveRefund } from "@/lib/payments/flutterwave";
import { go, str, num } from "./util";

async function guard() {
  const { user } = await requireRole("admin");
  const admin = createAdminClient();
  const log = (action: string, type: string, id: string, meta: any = null) =>
    admin.rpc("log_activity", { p_actor: user.id, p_action: action, p_type: type, p_id: id, p_meta: meta });
  return { user, admin, log };
}

export async function reviewApplication(f: FormData) {
  const { user, admin, log } = await guard();
  const id = str(f, "id"), decision = str(f, "decision"), note = str(f, "note");
  const { data: app } = await admin.from("instructor_applications").select("*").eq("id", id).single();
  if (!app || app.status !== "pending") go("/admin/applications", "err", "That application was already reviewed.");
  const approve = decision === "approve";
  await admin.from("instructor_applications").update({
    status: approve ? "approved" : "rejected", review_note: note, reviewed_by: user.id, reviewed_at: new Date().toISOString(),
  }).eq("id", id);
  if (approve) {
    await admin.from("profiles").update({ role: "instructor" }).eq("id", app!.user_id).eq("role", "student");
    await admin.from("instructor_profiles").upsert({
      user_id: app!.user_id, headline: app!.headline, bio: app!.bio,
      expertise: String(app!.expertise).split(",").map((x) => x.trim()).filter(Boolean),
      website: app!.portfolio_url || null, is_suspended: false,
    });
  }
  await log(`application_${decision}`, "application", id);
  go("/admin/applications", "msg", approve ? "Instructor approved." : "Application rejected.");
}

export async function setUserSuspended(f: FormData) {
  const { admin, log, user } = await guard();
  const id = str(f, "id"), s = str(f, "suspend") === "1";
  if (id === user.id) go(str(f, "back"), "err", "You cannot suspend your own account.");
  await admin.from("profiles").update({ is_suspended: s }).eq("id", id);
  await log(s ? "user_suspended" : "user_restored", "profile", id);
  go(str(f, "back"), "msg", s ? "Account suspended." : "Account restored.");
}

export async function setInstructorSuspended(f: FormData) {
  const { admin, log } = await guard();
  const id = str(f, "id"), s = str(f, "suspend") === "1";
  await admin.from("instructor_profiles").update({ is_suspended: s }).eq("user_id", id);
  if (s) await admin.from("courses").update({ status: "suspended" }).eq("instructor_id", id).in("status", ["published", "pending_review"]);
  await log(s ? "instructor_suspended" : "instructor_restored", "profile", id);
  go("/admin/instructors", "msg", s ? "Instructor suspended and their live courses taken down." : "Instructor restored. Re-publish their courses individually.");
}

export async function setInstructorCommission(f: FormData) {
  const { admin, log } = await guard();
  const rate = num(f, "rate");
  if (rate != null && (rate < 0 || rate > 100)) go("/admin/commissions", "err", "Rate must be between 0 and 100.");
  await admin.from("instructor_profiles").update({ commission_rate: rate }).eq("user_id", str(f, "id"));
  await log("instructor_commission_set", "profile", str(f, "id"), { rate });
  go("/admin/commissions", "msg", "Instructor commission updated. It applies to future sales only.");
}

export async function setCourseCommission(f: FormData) {
  const { admin, log } = await guard();
  const rate = num(f, "rate");
  if (rate != null && (rate < 0 || rate > 100)) go("/admin/commissions", "err", "Rate must be between 0 and 100.");
  await admin.from("courses").update({ commission_rate_override: rate }).eq("id", str(f, "id"));
  await log("course_commission_set", "course", str(f, "id"), { rate });
  go("/admin/commissions", "msg", "Course commission updated. It applies to future sales only.");
}

export async function reviewCourse(f: FormData) {
  const { admin, log } = await guard();
  const id = str(f, "id"), d = str(f, "decision"), back = str(f, "back") || "/admin/approvals";
  const patch: any =
    d === "approve" ? { status: "published", published_at: new Date().toISOString(), rejection_reason: null }
    : d === "reject" ? { status: "rejected", rejection_reason: str(f, "note") || "Does not meet our guidelines." }
    : d === "suspend" ? { status: "suspended", rejection_reason: str(f, "note") || null }
    : d === "restore" ? { status: "published" } : null;
  if (!patch) go(back, "err", "Unknown action.");
  await admin.from("courses").update(patch).eq("id", id);
  await log(`course_${d}`, "course", id, { note: str(f, "note") });
  go(back, "msg", "Course updated.");
}

export async function toggleFeatured(f: FormData) {
  const { admin, log } = await guard();
  await admin.from("courses").update({ is_featured: str(f, "on") === "1" }).eq("id", str(f, "id"));
  await log("course_featured_toggle", "course", str(f, "id"));
  go("/admin/courses", "msg", "Featured setting updated.");
}

export async function createCategory(f: FormData) {
  const { admin, user } = await guard();
  const name = str(f, "name");
  const { error } = await admin.from("categories").insert({ name, slug: slugify(name), description: str(f, "description") || null, created_by: user.id });
  go("/admin/categories", error ? "err" : "msg", error ? "That category already exists." : "Category created.");
}

export async function toggleCategory(f: FormData) {
  const { admin } = await guard();
  await admin.from("categories").update({ is_active: str(f, "on") === "1" }).eq("id", str(f, "id"));
  go("/admin/categories", "msg", "Category updated.");
}

export async function reviewWithdrawal(f: FormData) {
  await requireRole("admin");
  // Called with the admin's own session: the SQL function re-checks is_admin() and locks the row.
  const { data, error } = await createClient().rpc("fn_review_withdrawal", {
    p_id: str(f, "id"), p_action: str(f, "action"), p_reference: str(f, "reference"), p_note: str(f, "note"),
  });
  if (error) go("/admin/withdrawals", "err", error.message);
  go("/admin/withdrawals", data === "ok" ? "msg" : "err", data === "ok" ? "Withdrawal updated." : "This withdrawal was already processed.");
}

export async function refundOrder(f: FormData) {
  const { admin, user } = await guard();
  const id = str(f, "id"), reason = str(f, "reason") || "Refund requested";
  const { data: o } = await admin.from("orders").select("*, payments(provider, provider_reference, status)").eq("id", id).single();
  if (!o || o.status !== "paid") go("/admin/orders", "err", "Only paid orders can be refunded.");
  let ref = "manual";
  if (f.get("manual") !== "on") {
    const pay = (o!.payments || []).find((p: any) => p.status === "success");
    try {
      if (!pay) throw new Error("No successful payment found");
      ref = pay.provider === "paystack" ? await paystackRefund(o!.reference) : await flutterwaveRefund(pay.provider_reference, Number(o!.amount));
    } catch (e: any) {
      go("/admin/orders", "err", `Provider refund failed: ${e.message}. If you refunded in the provider dashboard, tick "refunded manually".`);
    }
  }
  const { data } = await admin.rpc("fn_refund_order", { p_order: id, p_admin: user.id, p_reason: reason, p_provider_ref: ref });
  go("/admin/orders", data === "refunded" ? "msg" : "err", data === "refunded" ? "Order refunded. Commission and instructor earnings reversed." : "Order could not be refunded.");
}

export async function saveSettings(f: FormData) {
  const { admin, log } = await guard();
  const rate = Number(str(f, "default_commission_rate"));
  if (!(rate >= 0 && rate <= 100)) go("/admin/settings", "err", "Commission must be between 0 and 100.");
  const rows = [
    { key: "default_commission_rate", value: rate },
    { key: "min_withdrawal_ngn", value: Number(str(f, "min_withdrawal_ngn")) || 0 },
    { key: "certificate_completion_percent", value: Math.min(100, Math.max(1, Number(str(f, "certificate_completion_percent")) || 90)) },
    { key: "support_email", value: str(f, "support_email") },
  ].map((r) => ({ ...r, updated_at: new Date().toISOString() }));
  await admin.from("platform_settings").upsert(rows);
  await log("settings_updated", "settings", "platform", Object.fromEntries(rows.map((r) => [r.key, r.value])));
  go("/admin/settings", "msg", "Settings saved. New commission rates apply to future sales only.");
}

export async function moderateReview(f: FormData) {
  const { admin, log } = await guard();
  const id = str(f, "id"), a = str(f, "action");
  if (a === "delete") await admin.from("reviews").delete().eq("id", id);
  else await admin.from("reviews").update(a === "hide" ? { is_hidden: true, is_reported: false } : a === "show" ? { is_hidden: false } : { is_reported: false }).eq("id", id);
  await log(`review_${a}`, "review", id);
  go("/admin/reviews", "msg", "Review updated.");
}

export async function grantAccess(f: FormData) {
  const { admin, log } = await guard();
  const email = str(f, "email").toLowerCase();
  const { data: p } = await admin.from("profiles").select("id").ilike("email", email).maybeSingle();
  if (!p) go("/admin/students", "err", "No account with that email.");
  const { error } = await admin.from("enrolments").upsert(
    { user_id: p!.id, course_id: str(f, "course_id"), source: "grant", revoked_at: null }, { onConflict: "user_id,course_id" });
  await log("access_granted", "course", str(f, "course_id"), { user: p!.id });
  go("/admin/students", error ? "err" : "msg", error ? error.message : "Access granted.");
}
