import { createClient } from "@/lib/supabase/server";
import { Notice, Pager, Table, StatusBadge, pageParams } from "@/components/ui";
import { date, ngn } from "@/lib/format";
import { setInstructorCommission, setCourseCommission } from "@/lib/actions/admin";
export default async function Commissions({ searchParams: sp }: { searchParams: any }) {
  const sb = createClient();
  const { page, size, from, to } = pageParams(sp);
  const [{ data: def }, { data: ins }, { data: co }, { data, count }] = await Promise.all([
    sb.from("platform_settings").select("value").eq("key", "default_commission_rate").single(),
    sb.from("profiles").select("id, full_name, instructor_profiles(commission_rate)").eq("role", "instructor").order("full_name"),
    sb.from("courses").select("id, title, commission_rate_override, is_platform_owned").eq("is_platform_owned", false).order("title").limit(200),
    sb.from("commissions").select("*, courses(title)", { count: "exact" }).order("created_at", { ascending: false }).range(from, to),
  ]);
  return (<><div className="row between"><h1>Commission management</h1><a className="btn ghost sm" href="/api/admin/export/commissions">Export CSV</a></div><Notice sp={sp} />
    <p>Default platform commission: <b>{String(def?.value)}%</b> (change under <a href="/admin/settings">Platform settings</a>). Order of precedence: course override, instructor rate, default. Changes affect future sales only. TekSkool-owned courses keep 100%.</p>
    <div className="grid2">
      <form action={setInstructorCommission} className="panel stack"><h3>Instructor-specific rate</h3>
        <select name="id" aria-label="Instructor">{(ins || []).map((i: any) => { const r = (Array.isArray(i.instructor_profiles) ? i.instructor_profiles[0] : i.instructor_profiles)?.commission_rate; return <option key={i.id} value={i.id}>{i.full_name} ({r != null ? `${r}%` : "default"})</option>; })}</select>
        <input name="rate" type="number" min={0} max={100} step="0.5" placeholder="Percent (blank = use default)" aria-label="Rate" /><button className="btn sm">Save</button></form>
      <form action={setCourseCommission} className="panel stack"><h3>Course-specific rate</h3>
        <select name="id" aria-label="Course">{(co || []).map((c: any) => <option key={c.id} value={c.id}>{c.title} ({c.commission_rate_override != null ? `${c.commission_rate_override}%` : "inherit"})</option>)}</select>
        <input name="rate" type="number" min={0} max={100} step="0.5" placeholder="Percent (blank = inherit)" aria-label="Rate" /><button className="btn sm">Save</button></form>
    </div>
    <h2 className="mt">Commission records</h2>
    <Table head={["Date", "Course", "Gross", "Rate", "Platform", "Instructor", "Status"]} empty="No commissions yet.">
      {(data || []).map((r: any) => <tr key={r.id}><td>{date(r.created_at)}</td><td>{r.courses?.title}</td><td>{ngn(r.gross_amount)}</td><td>{r.rate}%</td><td>{ngn(r.platform_amount)}</td><td>{ngn(r.instructor_amount)}</td><td><StatusBadge s={r.status} /></td></tr>)}
    </Table>
    <Pager page={page} total={count || 0} size={size} base="/admin/commissions" params={{}} /></>);
}
