import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Table, Stat, StatusBadge, Notice } from "@/components/ui";
import { date, ngn } from "@/lib/format";
import { requestWithdrawal } from "@/lib/actions/instructor";
export default async function Withdrawals({ searchParams }: { searchParams: any }) {
  const { user } = await requireRole("instructor", "/instructor/withdrawals");
  const sb = createClient();
  const [{ data: s }, { data: w }, { data: pay }, { data: min }] = await Promise.all([
    sb.rpc("fn_instructor_stats"),
    sb.from("withdrawals").select("*").eq("instructor_id", user.id).order("created_at", { ascending: false }),
    sb.from("instructor_payout_details").select("user_id").eq("user_id", user.id).maybeSingle(),
    sb.from("platform_settings").select("value").eq("key", "min_withdrawal_ngn").single(),
  ]);
  return (<>
    <h1>Withdrawals</h1><Notice sp={searchParams} />
    <div className="stats"><Stat label="Available balance" value={ngn(s?.available_balance)} /><Stat label="Pending withdrawals" value={ngn(s?.pending_withdrawals)} /><Stat label="Paid out" value={ngn(s?.paid_out)} /></div>
    {pay ? (
      <form action={requestWithdrawal} className="inline-form panel"><div><label htmlFor="amount">Amount (NGN)</label><input id="amount" name="amount" type="number" min={Number(min?.value ?? 0)} max={Number(s?.available_balance ?? 0)} step="1" required /><div className="hint">Minimum {ngn(min?.value)}. Paid to the account in your payout settings.</div></div><button className="btn">Request withdrawal</button></form>
    ) : <div className="notice">Add your bank details under <a href="/instructor/settings">Profile and payout</a> before requesting a withdrawal.</div>}
    <h2 className="mt">History</h2>
    <Table head={["Requested", "Amount", "Status", "Reference", "Note"]} empty="No withdrawals yet.">
      {(w || []).map((r: any) => <tr key={r.id}><td>{date(r.created_at)}</td><td>{ngn(r.amount)}</td><td><StatusBadge s={r.status} /></td><td>{r.payout_reference || "-"}</td><td>{r.admin_note || ""}</td></tr>)}
    </Table></>);
}
