import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { Table, StatusBadge } from "@/components/ui";
import { date, ngn } from "@/lib/format";
export default async function Purchases() {
  const { user } = await requireUser();
  const { data } = await createClient().from("orders").select("id, reference, amount, status, provider, created_at, courses(title)").eq("user_id", user.id).order("created_at", { ascending: false });
  return (<><h1>Purchase history</h1>
    <Table head={["Date", "Course", "Reference", "Amount", "Status"]} empty="No purchases yet.">
      {(data || []).map((o: any) => <tr key={o.id}><td>{date(o.created_at)}</td><td>{o.courses?.title}</td><td>{o.reference}</td><td>{ngn(o.amount)}</td><td><StatusBadge s={o.status} /></td></tr>)}
    </Table></>);
}
