import { createClient } from "@/lib/supabase/server";
import { Notice, StatusBadge, Pager, pageParams } from "@/components/ui";
import { date } from "@/lib/format";
import { reviewApplication } from "@/lib/actions/admin";
export default async function Apps({ searchParams: sp }: { searchParams: any }) {
  const { page, size, from, to } = pageParams(sp, 15);
  const status = sp.status || "pending";
  const { data, count } = await createClient().from("instructor_applications").select("*, profiles!instructor_applications_user_id_fkey(full_name, email)", { count: "exact" }).eq("status", status).order("created_at").range(from, to);
  return (<><h1>Instructor applications</h1><Notice sp={sp} />
    <div className="row" style={{ marginBottom: 16 }}>{["pending", "approved", "rejected"].map((s) => <a key={s} className={`chip ${s === status ? "on" : ""}`} href={`?status=${s}`}>{s}</a>)}</div>
    {(data || []).length === 0 && <p className="muted">No {status} applications.</p>}
    {(data || []).map((a: any) => (
      <div className="panel stack" key={a.id} style={{ marginBottom: 14 }}>
        <div className="row between"><h3 style={{ margin: 0 }}>{a.profiles?.full_name} <span className="small muted">{a.profiles?.email}</span></h3><StatusBadge s={a.status} /></div>
        <div><b>{a.headline}</b><br /><span className="small muted">Expertise: {a.expertise} &middot; Applied {date(a.created_at)}</span></div>
        <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{a.bio}</p>
        {a.experience && <p className="small"><b>Experience:</b> {a.experience}</p>}
        {a.course_idea && <p className="small"><b>First course idea:</b> {a.course_idea}</p>}
        {a.portfolio_url && <a className="small" href={a.portfolio_url} target="_blank" rel="noopener noreferrer nofollow">Portfolio</a>}
        {a.status === "pending" ? (
          <form action={reviewApplication} className="inline-form"><input type="hidden" name="id" value={a.id} />
            <div className="grow"><input name="note" placeholder="Note to applicant (optional)" aria-label="Note" /></div>
            <button name="decision" value="approve" className="btn sm">Approve</button><button name="decision" value="reject" className="btn danger sm">Reject</button></form>
        ) : a.review_note && <p className="small muted">Note: {a.review_note}</p>}
      </div>))}
    <Pager page={page} total={count || 0} size={size} base="/admin/applications" params={{ status }} /></>);
}
