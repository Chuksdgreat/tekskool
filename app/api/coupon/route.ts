import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { priceCourse } from "@/lib/pricing";

export async function POST(req: Request) {
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) return NextResponse.json({ error: "Log in first" }, { status: 401 });
  const { courseId, code } = await req.json();
  const admin = createAdminClient();
  const { data: course } = await admin.from("courses").select("id, instructor_id, price_ngn, discount_price_ngn, status").eq("id", courseId).eq("status", "published").single();
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
  const p = await priceCourse(admin, course, code);
  return NextResponse.json({ error: p.error, amount: p.amount, discount: p.discount });
}
