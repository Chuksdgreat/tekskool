import { createClient } from "@/lib/supabase/server";
import { Notice, Pager, Table, StatusBadge, pageParams } from "@/components/ui";
import { date } from "@/lib/format";
import { setUserSuspended, grantAccess } from "@/lib/actions/admin";
export default async function Students({ searchParams: sp }: { searchParams: any }) {
  const sb = createClient();
  const { page, size, from, to } = pageParams(sp);
  let q = sb.from("profiles").select("*", { count: "exact" }).eq("role", "student").order("created_at", { ascending: false });
  if (sp.q) { const t = String(sp.q).replace(/[%,()]/g, " "); q = q.or(`full_name.ilike.%${t}%,email.ilike.%${t}%`); }
  const [{ data, count }, { data: courses }] = await Promise.all([q.range(from, to), sb.from("courses").select("id, title").eq("status", "published").order("title")]);
  return (<><div className="row between"><h1>Students</h1><a className="btn ghost sm" href="/api/admin/export/students">Export CSV</a></div><Notice sp={sp} />
    <form className="inline-form" style={{ marginBottom: 16 }}><input name="q" defaultValue={sp.q} placeholder="Search name or email" aria-label="Search" /><button className="btn sm">Search</button></form>
    <Table head={["Name", "Email", "Joined", "Status", ""]}>
      {(data || []).map((p: any) => <tr key={p.id}><td>{p.full_name || "-"}</td><td>{p.email}</td><td>{date(p.created_at)}</td><td>{p.is_suspended ? <StatusBadge s="suspended" /> : <StatusBadge s="active" />}</td>
        <td><form action={setUserSuspended}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value="/admin/students" /><input type="hidden" name="suspend" value={p.is_suspended ? "0" : "1"} /><button className={`btn sm ${p.is_suspended ? "" : "danger"}`}>{p.is_suspended ? "Restore" : "Suspend"}</button></form></td></tr>)}
    </Table>
    <Pager page={page} total={count || 0} size={size} base="/admin/students" params={{ q: sp.q }} />
    <form action={grantAccess} className="panel inline-form mt"><div><label htmlFor="ge">Grant free access (e.g. staff, scholarships)</label><input id="ge" name="email" type="email" placeholder="Student email" required /></div>
      <select name="course_id" aria-label="Course" required>{(courses || []).map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><button className="btn sm">Grant access</button></form></>);
}
