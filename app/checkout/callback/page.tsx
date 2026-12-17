import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { verifyAndComplete } from "@/lib/payments";

export const dynamic = "force-dynamic";

export default async function Callback({ searchParams }: { searchParams: any }) {
  await requireUser("/dashboard");
  const provider = searchParams.provider === "flutterwave" ? "flutterwave" : "paystack";
  const ref = String(searchParams.reference || searchParams.trxref || searchParams.tx_ref || "");
  const sb = createClient();
  const { data: order } = ref ? await sb.from("orders").select("id, status, course_id, courses(slug, title)").eq("reference", ref).maybeSingle() : { data: null };  // RLS: own orders only
  if (!order) return <div className="section"><div className="wrap narrow"><h1>Order not found</h1><p>We could not find that order on your account.</p><a className="btn" href="/dashboard">Go to dashboard</a></div></div>;

  const course: any = order.courses;
  let result = order.status === "paid" ? "paid" : await verifyAndComplete(provider, ref);
  if (result === "already_processed") result = "paid";

  return (
    <div className="section"><div className="wrap narrow stack">
      {result === "paid" ? (<><h1>Payment confirmed</h1><p>You now have access to <b>{course?.title}</b>.</p><a className="btn" href={`/learn/${course?.slug}`}>Start learning</a></>)
        : result === "pending" ? (<><h1>Payment is still processing</h1><p>Your bank has not confirmed it yet. Course access is granted automatically once it is verified. You can refresh this page in a moment.</p><a className="btn ghost" href="">Refresh</a></>)
        : result === "duplicate_enrolment" ? (<><h1>You already own this course</h1><p>We detected a second payment for the same course. Our team will refund the duplicate; contact support with reference {ref} if you need help.</p><a className="btn" href="/dashboard">My learning</a></>)
        : (<><h1>Payment not completed</h1><p>We could not verify a successful payment, so no access was granted and you were not charged for this order. You can try again.</p><a className="btn" href={`/courses/${course?.slug}`}>Back to course</a></>)}
    </div></div>
  );
}
