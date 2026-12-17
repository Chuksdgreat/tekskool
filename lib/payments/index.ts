import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { paystackVerify } from "./paystack";
import { flutterwaveVerify } from "./flutterwave";

export type Provider = "paystack" | "flutterwave";

/**
 * The single place where an order becomes paid. Called from the redirect callback AND the webhooks.
 * The provider is always asked directly; nothing the browser or webhook body claims is trusted.
 * fn_complete_order is idempotent and row-locked, so concurrent calls cannot double-enrol or double-commission.
 */
export async function verifyAndComplete(provider: Provider, reference: string) {
  const admin = createAdminClient();
  const v = provider === "paystack" ? await paystackVerify(reference) : await flutterwaveVerify(reference);
  if (v.state === "success") {
    const { data, error } = await admin.rpc("fn_complete_order", {
      p_reference: reference, p_provider: provider, p_provider_ref: (v as any).providerRef,
      p_amount: (v as any).amount, p_currency: (v as any).currency, p_raw: v.raw,
    });
    if (error) throw error;
    return String(data);
  }
  if (v.state === "failed") { await admin.rpc("fn_mark_order_failed", { p_reference: reference }); return "failed"; }
  return "pending";
}
