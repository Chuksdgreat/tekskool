import { createClient } from "@/lib/supabase/server";
import { Notice } from "@/components/ui";
import { saveSettings } from "@/lib/actions/admin";
export default async function Settings({ searchParams }: { searchParams: any }) {
  const sb = createClient();
  const [{ data }, { data: logs }] = await Promise.all([sb.from("platform_settings").select("key, value"), sb.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(25)]);
  const s: Record<string, any> = Object.fromEntries((data || []).map((r: any) => [r.key, r.value]));
  return (<div className="stack"><h1>Platform settings</h1><Notice sp={searchParams} />
    <form action={saveSettings} className="panel narrow">
      <div className="field"><label htmlFor="d">Default platform commission (%)</label><input id="d" name="default_commission_rate" type="number" min={0} max={100} step="0.5" defaultValue={s.default_commission_rate} required /><div className="hint">Example: at 20%, a ₦20,000 sale pays the instructor ₦16,000.</div></div>
      <div className="field"><label htmlFor="m">Minimum withdrawal (NGN)</label><input id="m" name="min_withdrawal_ngn" type="number" min={0} defaultValue={s.min_withdrawal_ngn} /></div>
      <div className="field"><label htmlFor="c">Lesson completion needed for a certificate (%)</label><input id="c" name="certificate_completion_percent" type="number" min={1} max={100} defaultValue={s.certificate_completion_percent} /></div>
      <div className="field"><label htmlFor="e">Support email</label><input id="e" name="support_email" type="email" defaultValue={s.support_email} /></div>
      <button className="btn">Save settings</button></form>
    <h2>Recent activity (audit log)</h2>
    <div className="tablewrap"><table><thead><tr><th>When</th><th>Action</th><th>Entity</th></tr></thead><tbody>
      {(logs || []).map((l: any) => <tr key={l.id}><td>{new Date(l.created_at).toLocaleString("en-GB")}</td><td>{l.action}</td><td>{l.entity_type} {String(l.entity_id).slice(0, 8)}</td></tr>)}</tbody></table></div></div>);
}
