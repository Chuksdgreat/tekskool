import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Table, Stat, StatusBadge } from "@/components/ui";
import { date, ngn } from "@/lib/format";
export default async function Earnings() {
  const { user } = await requireRole("instructor", "/instructor/earnings");
  const sb = createClient();
  const [{ data: sales }, { data: ledger }, { data: s }] = await Promise.all([
    sb.from("commissions").select("id, created_at, gross_amount, rate, platform_amount, instructor_amount, status, courses(title)").eq("instructor_id", user.id).order("created_at", { ascending: false }).limit(200),
    sb.from("instructor_earnings").select("*").eq("instructor_id", user.id).order("created_at", { ascending: false }).limit(200),
    sb.rpc("fn_instructor_stats"),
  ]);
  return (<>
    <h1>Sales and earnings</h1>
    <div className="stats"><Stat label="Gross sales" value={ngn(s?.gross_earnings)} /><Stat label="Platform commission" value={ngn(s?.platform_commission)} /><Stat label="Net earnings" value={ngn(s?.net_earnings)} /><Stat label="Available balance" value={ngn(s?.available_balance)} /></div>
    <h2>Sales history</h2>
    <Table head={["Date", "Course", "Sale", "Commission", "Your share", "Status"]} empty="No sales yet.">
      {(sales || []).map((r: any) => <tr key={r.id}><td>{date(r.created_at)}</td><td>{r.courses?.title}</td><td>{ngn(r.gross_amount)}</td><td>{ngn(r.platform_amount)} ({r.rate}%)</td><td>{ngn(r.instructor_amount)}</td><td><StatusBadge s={r.status} /></td></tr>)}
    </Table>
    <h2 className="mt">Earnings ledger</h2>
    <Table head={["Date", "Entry", "Amount", "Description"]} empty="No entries yet.">
      {(ledger || []).map((r: any) => <tr key={r.id}><td>{date(r.created_at)}</td><td>{r.entry_type.replace("_", " ")}</td><td>{ngn(r.amount)}</td><td>{r.description}</td></tr>)}
    </Table></>);
}
