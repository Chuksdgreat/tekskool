import { createClient } from "@/lib/supabase/server";
import { Notice, Pager, Table, Stars, pageParams } from "@/components/ui";
import { date } from "@/lib/format";
import { moderateReview } from "@/lib/actions/admin";
export default async function Reviews({ searchParams: sp }: { searchParams: any }) {
  const { page, size, from, to } = pageParams(sp);
  let q = createClient().from("reviews").select("*, courses(title), profiles(full_name)", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.filter === "reported") q = q.eq("is_reported", true);
  const { data, count } = await q.range(from, to);
  const Btn = ({ id, a, label, d }: any) => <button name="action" value={a} className={`btn ${d ? "danger" : "ghost"} sm`}>{label}</button>;
  return (<><h1>Reviews and ratings</h1><Notice sp={sp} />
    <div className="row" style={{ marginBottom: 16 }}><a className={`chip ${!sp.filter ? "on" : ""}`} href="?">All</a><a className={`chip ${sp.filter === "reported" ? "on" : ""}`} href="?filter=reported">Reported</a></div>
    <Table head={["Date", "Course", "Student", "Rating", "Review", "Flags", ""]} empty="No reviews.">
      {(data || []).map((r: any) => <tr key={r.id}><td>{date(r.created_at)}</td><td>{r.courses?.title}</td><td>{r.profiles?.full_name}</td><td><Stars value={r.rating} /></td><td>{r.comment}</td><td>{r.is_reported && <span className="badge warn">Reported</span>} {r.is_hidden && <span className="badge bad">Hidden</span>}</td>
        <td><form action={moderateReview} className="row"><input type="hidden" name="id" value={r.id} />{r.is_hidden ? <Btn a="show" label="Show" /> : <Btn a="hide" label="Hide" />}{r.is_reported && <Btn a="dismiss" label="Dismiss report" />}<Btn a="delete" label="Delete" d /></form></td></tr>)}
    </Table><Pager page={page} total={count || 0} size={size} base="/admin/reviews" params={{ filter: sp.filter }} /></>);
}
