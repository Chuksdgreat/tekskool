import { createClient } from "@/lib/supabase/server";
import { Pager, Table, pageParams, withInstructors } from "@/components/ui";
import { date, ngn } from "@/lib/format";
export default async function Earnings({ searchParams: sp }: { searchParams: any }) {
  const sb = createClient();
  const { page, size, from, to } = pageParams(sp);
  const { data: all } = await sb.from("instructor_earnings").select("instructor_id, amount");
  const bal = new Map<string, number>();
  (all || []).forEach((e: any) => bal.set(e.instructor_id, (bal.get(e.instructor_id) || 0) + Number(e.amount)));
  const { data: names } = await sb.from("profiles").select("id, full_name, email").in("id", [...bal.keys()].length ? [...bal.keys()] : ["00000000-0000-0000-0000-000000000000"]);
  const { data, count } = await sb.from("instructor_earnings").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(from, to);
  const nm = new Map((names || []).map((n: any) => [n.id, n.full_name || n.email]));
  return (<><div className="row between"><h1>Instructor earnings</h1><a className="btn ghost sm" href="/api/admin/export/earnings">Export CSV</a></div>
    <h2>Available balances</h2>
    <Table head={["Instructor", "Available balance"]} empty="No earnings yet.">{[...bal.entries()].map(([id, b]) => <tr key={id}><td>{nm.get(id)}</td><td>{ngn(b)}</td></tr>)}</Table>
    <h2 className="mt">Ledger</h2>
    <Table head={["Date", "Instructor", "Entry", "Amount", "Description"]} empty="No entries yet.">
      {(data || []).map((r: any) => <tr key={r.id}><td>{date(r.created_at)}</td><td>{nm.get(r.instructor_id)}</td><td>{r.entry_type.replace("_", " ")}</td><td>{ngn(r.amount)}</td><td>{r.description}</td></tr>)}
    </Table><Pager page={page} total={count || 0} size={size} base="/admin/earnings" params={{}} /></>);
}
