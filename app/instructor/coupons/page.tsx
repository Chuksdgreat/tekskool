import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Table, Notice } from "@/components/ui";
import { date } from "@/lib/format";
import { createCoupon, toggleCoupon } from "@/lib/actions/instructor";
export default async function Coupons({ searchParams }: { searchParams: any }) {
  const { user } = await requireRole("instructor", "/instructor/coupons");
  const sb = createClient();
  const [{ data: cs }, { data: courses }] = await Promise.all([
    sb.from("coupons").select("*, courses(title)").eq("instructor_id", user.id).order("created_at", { ascending: false }),
    sb.from("courses").select("id, title").eq("instructor_id", user.id),
  ]);
  return (<><h1>Discount coupons</h1><Notice sp={searchParams} />
    <p className="small muted">Coupons reduce the price paid, so your earnings are calculated on the discounted amount.</p>
    <form action={createCoupon} className="panel grid2">
      <div className="field"><label htmlFor="code">Code</label><input id="code" name="code" required pattern="[A-Za-z0-9_-]{3,24}" /></div>
      <div className="field"><label htmlFor="course_id">Applies to</label><select id="course_id" name="course_id"><option value="">All my courses</option>{(courses || []).map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
      <div className="field"><label htmlFor="discount_type">Type</label><select id="discount_type" name="discount_type"><option value="percent">Percent off</option><option value="fixed">Fixed amount (NGN)</option></select></div>
      <div className="field"><label htmlFor="value">Value</label><input id="value" name="value" type="number" min={1} step="1" required /></div>
      <div className="field"><label htmlFor="max_redemptions">Max uses (optional)</label><input id="max_redemptions" name="max_redemptions" type="number" min={1} /></div>
      <div className="field"><label htmlFor="expires_at">Expires (optional)</label><input id="expires_at" name="expires_at" type="date" /></div>
      <div><button className="btn">Create coupon</button></div></form>
    <h2 className="mt">Your coupons</h2>
    <Table head={["Code", "Discount", "Course", "Used", "Expires", ""]} empty="No coupons yet.">
      {(cs || []).map((c: any) => <tr key={c.id}><td><b>{c.code}</b></td><td>{c.discount_type === "percent" ? `${c.value}%` : `₦${c.value}`}</td><td>{c.courses?.title || "All"}</td><td>{c.redeemed_count}{c.max_redemptions ? ` / ${c.max_redemptions}` : ""}</td><td>{date(c.expires_at)}</td>
        <td><form action={toggleCoupon}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={c.is_active ? "0" : "1"} /><button className="btn ghost sm">{c.is_active ? "Disable" : "Enable"}</button></form></td></tr>)}
    </Table></>);
}
