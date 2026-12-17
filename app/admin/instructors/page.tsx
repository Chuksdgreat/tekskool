import { createClient } from "@/lib/supabase/server";
import { Notice, Pager, Table, StatusBadge, pageParams } from "@/components/ui";
import { date } from "@/lib/format";
import { setInstructorSuspended } from "@/lib/actions/admin";
export default async function Instructors({ searchParams: sp }: { searchParams: any }) {
  const { page, size, from, to } = pageParams(sp);
  let q = createClient().from("profiles").select("*, instructor_profiles(headline, is_suspended, commission_rate)", { count: "exact" }).eq("role", "instructor").order("created_at", { ascending: false });
  if (sp.q) { const t = String(sp.q).replace(/[%,()]/g, " "); q = q.or(`full_name.ilike.%${t}%,email.ilike.%${t}%`); }
  const { data, count } = await q.range(from, to);
  return (<><div className="row between"><h1>Instructors</h1><a className="btn ghost sm" href="/api/admin/export/instructors">Export CSV</a></div><Notice sp={sp} />
    <form className="inline-form" style={{ marginBottom: 16 }}><input name="q" defaultValue={sp.q} placeholder="Search name or email" aria-label="Search" /><button className="btn sm">Search</button></form>
    <Table head={["Name", "Email", "Headline", "Commission", "Joined", "Status", ""]}>
      {(data || []).map((p: any) => { const ip = Array.isArray(p.instructor_profiles) ? p.instructor_profiles[0] : p.instructor_profiles; const sus = ip?.is_suspended;
        return <tr key={p.id}><td>{p.full_name}</td><td>{p.email}</td><td>{ip?.headline}</td><td>{ip?.commission_rate != null ? `${ip.commission_rate}%` : "default"}</td><td>{date(p.created_at)}</td><td><StatusBadge s={sus ? "suspended" : "active"} /></td>
          <td><form action={setInstructorSuspended}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="suspend" value={sus ? "0" : "1"} /><button className={`btn sm ${sus ? "" : "danger"}`}>{sus ? "Restore" : "Suspend"}</button></form></td></tr>; })}
    </Table>
    <Pager page={page} total={count || 0} size={size} base="/admin/instructors" params={{ q: sp.q }} /></>);
}
