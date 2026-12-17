import { createClient } from "@/lib/supabase/server";
import { Notice, Pager, StatusBadge, pageParams } from "@/components/ui";
import { date, ngn } from "@/lib/format";
import { reviewWithdrawal } from "@/lib/actions/admin";
export default async function Withdrawals({ searchParams: sp }: { searchParams: any }) {
  const { page, size, from, to } = pageParams(sp, 15);
  const status = sp.status || "open";
  let q = createClient().from("withdrawals").select("*, profiles!withdrawals_instructor_id_fkey(full_name, email)", { count: "exact" }).order("created_at", { ascending: status === "open" });
  q = status === "open" ? q.in("status", ["pending", "approved"]) : q.eq("status", status);
  const { data, count } = await q.range(from, to);
  return (<><div className="row between"><h1>Withdrawals</h1><a className="btn ghost sm" href="/api/admin/export/withdrawals">Export CSV</a></div><Notice sp={sp} />
    <p className="small muted">Pay the instructor from your bank, then enter the transfer reference and mark as paid. Each payout reference can only be used once.</p>
    <div className="row" style={{ marginBottom: 16 }}>{["open", "paid", "rejected"].map((s) => <a key={s} className={`chip ${s === status ? "on" : ""}`} href={`?status=${s}`}>{s}</a>)}</div>
    {(data || []).length === 0 && <p className="muted">Nothing here.</p>}
    {(data || []).map((w: any) => (
      <div className="panel stack" key={w.id} style={{ marginBottom: 14 }}>
        <div className="row between"><h3 style={{ margin: 0 }}>{ngn(w.amount)} <span className="small muted">for {w.profiles?.full_name} ({w.profiles?.email})</span></h3><StatusBadge s={w.status} /></div>
        <div className="small">Requested {date(w.created_at)}. Pay to <b>{w.bank_snapshot?.account_name}</b>, {w.bank_snapshot?.bank_name}, <b>{w.bank_snapshot?.account_number}</b></div>
        {w.payout_reference && <div className="small">Reference: {w.payout_reference}</div>}
        {["pending", "approved"].includes(w.status) && (
          <form action={reviewWithdrawal} className="inline-form"><input type="hidden" name="id" value={w.id} />
            <div><input name="reference" placeholder="Payout reference" aria-label="Payout reference" /></div><div className="grow"><input name="note" placeholder="Note (optional)" aria-label="Note" /></div>
            {w.status === "pending" && <button name="action" value="approve" className="btn ghost sm">Approve</button>}
            <button name="action" value="pay" className="btn sm">Mark as paid</button><button name="action" value="reject" className="btn danger sm">Reject</button></form>)}
      </div>))}
    <Pager page={page} total={count || 0} size={size} base="/admin/withdrawals" params={{ status }} /></>);
}
