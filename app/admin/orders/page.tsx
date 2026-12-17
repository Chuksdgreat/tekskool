import { createClient } from "@/lib/supabase/server";
import { Notice, Pager, Table, StatusBadge, pageParams } from "@/components/ui";
import { date, ngn } from "@/lib/format";
import { refundOrder } from "@/lib/actions/admin";
export default async function Orders({ searchParams: sp }: { searchParams: any }) {
  const { page, size, from, to } = pageParams(sp);
  let q = createClient().from("orders").select("*, courses(title), profiles(email)", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.q) q = q.ilike("reference", `%${String(sp.q).replace(/[%,()]/g, " ")}%`);
  const { data, count } = await q.range(from, to);
  return (<><div className="row between"><h1>Orders and transactions</h1><a className="btn ghost sm" href="/api/admin/export/orders">Export CSV</a></div><Notice sp={sp} />
    <form className="inline-form" style={{ marginBottom: 16 }}><input name="q" defaultValue={sp.q} placeholder="Reference" aria-label="Reference" />
      <select name="status" defaultValue={sp.status || ""} aria-label="Status"><option value="">All</option>{["pending", "paid", "failed", "refunded"].map((s) => <option key={s}>{s}</option>)}</select><button className="btn sm">Filter</button></form>
    <Table head={["Date", "Reference", "Buyer", "Course", "Amount", "Provider", "Status", "Refund"]}>
      {(data || []).map((o: any) => <tr key={o.id}><td>{date(o.created_at)}</td><td>{o.reference}{o.note && <div className="small muted">{o.note}</div>}</td><td>{o.profiles?.email}</td><td>{o.courses?.title}</td><td>{ngn(o.amount)}</td><td>{o.provider}</td><td><StatusBadge s={o.status} /></td>
        <td>{o.status === "paid" && o.amount > 0 && <details><summary className="small">Refund</summary><form action={refundOrder} className="stack" style={{ minWidth: 220 }}><input type="hidden" name="id" value={o.id} /><input name="reason" placeholder="Reason" aria-label="Reason" required />
          <label className="small"><input type="checkbox" name="manual" style={{ width: "auto", marginRight: 6 }} />I refunded manually on the provider dashboard</label><button className="btn danger sm">Refund in full</button></form></details>}</td></tr>)}
    </Table>
    <Pager page={page} total={count || 0} size={size} base="/admin/orders" params={{ q: sp.q, status: sp.status }} /></>);
}
