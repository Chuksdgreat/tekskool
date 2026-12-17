import "server-only";
import { effectivePrice } from "@/lib/format";

/** All pricing is computed on the server. The browser never sends an amount. */
export async function priceCourse(admin: any, course: any, code?: string | null) {
  const list = effectivePrice(course);
  let coupon: any = null, discount = 0, error: string | null = null;
  if (code?.trim()) {
    const { data } = await admin.from("coupons").select("*").ilike("code", code.trim()).maybeSingle();
    const now = new Date();
    if (!data || !data.is_active) error = "Coupon not found";
    else if (data.expires_at && new Date(data.expires_at) < now) error = "Coupon has expired";
    else if (data.max_redemptions != null && data.redeemed_count >= data.max_redemptions) error = "Coupon has been fully redeemed";
    else if (data.course_id && data.course_id !== course.id) error = "Coupon does not apply to this course";
    else if (data.instructor_id && data.instructor_id !== course.instructor_id) error = "Coupon does not apply to this course";
    else {
      coupon = data;
      discount = data.discount_type === "percent" ? Math.round(list * Number(data.value)) / 100 : Number(data.value);
      discount = Math.min(Math.max(discount, 0), list);
    }
  }
  return { list, discount, amount: Math.round((list - discount) * 100) / 100, coupon, error };
}
