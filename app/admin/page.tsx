import { createClient } from "@/lib/supabase/server";
import { Stat, Table, Notice } from "@/components/ui";
import { ngn } from "@/lib/format";
export const metadata = { title: "Admin overview" };
export default async function Admin({ searchParams }: { searchParams: any }) {
  const sb = createClient();
  const [{ data: s }, { data: monthly }, { data: best }] = await Promise.all([
    sb.rpc("fn_admin_stats"), sb.rpc("fn_admin_monthly_revenue"),
    sb.from("courses").select("id, title, enrolment_count, price_ngn").eq("status", "published").order("enrolment_count", { ascending: false }).limit(5),
  ]);
  const max = Math.max(1, ...(monthly || []).map((m: any) => Number(m.platform)));
  return (<><h1>Platform overview</h1><Notice sp={searchParams} />
    <div className="stats">
      <Stat label="Students" value={s?.students ?? 0} /><Stat label="Instructors" value={s?.instructors ?? 0} /><Stat label="Courses" value={s?.courses ?? 0} /><Stat label="Enrolments" value={s?.enrolments ?? 0} />
      <Stat label="Paid orders" value={s?.sales_count ?? 0} /><Stat label="Total sales" value={ngn(s?.total_sales)} /><Stat label="Platform revenue" value={ngn(s?.platform_revenue)} /><Stat label="Instructor earnings" value={ngn(s?.instructor_earnings)} />
      <Stat label="Refunded" value={ngn(s?.refunded)} />
      <a className="stat" href="/admin/applications"><span>Pending applications</span><b>{s?.pending_applications ?? 0}</b></a>
      <a className="stat" href="/admin/approvals"><span>Pending course approvals</span><b>{s?.pending_courses ?? 0}</b></a>
      <a className="stat" href="/admin/withdrawals"><span>Pending withdrawals</span><b>{s?.pending_withdrawals ?? 0}</b></a>
    </div>
    <h2>Monthly platform revenue</h2>
    {(monthly || []).length === 0 ? <p className="muted">Revenue will chart here after the first sale.</p> :
      <div className="panel"><div className="chart">{(monthly || []).map((m: any) => <div key={m.month} title={`${ngn(m.platform)} platform revenue`}><i style={{ height: `${(Number(m.platform) / max) * 100}%` }} /><small>{String(m.month).slice(0, 7)}</small></div>)}</div></div>}
    <h2 className="mt">Best-selling courses</h2>
    <Table head={["Course", "Enrolments", "Price"]} empty="No published courses yet.">{(best || []).map((c: any) => <tr key={c.id}><td>{c.title}</td><td>{c.enrolment_count}</td><td>{ngn(c.price_ngn)}</td></tr>)}</Table></>);
}
