import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { Table } from "@/components/ui";
import { date } from "@/lib/format";
export default async function Certs() {
  const { user } = await requireUser();
  const { data } = await createClient().from("certificates").select("*").eq("user_id", user.id).order("issued_at", { ascending: false });
  return (<><h1>Certificates</h1>
    <Table head={["Course", "Issued", "Certificate ID", ""]} empty="Complete a course to earn your first certificate.">
      {(data || []).map((c: any) => <tr key={c.id}><td>{c.course_title}</td><td>{date(c.issued_at)}</td><td>{c.certificate_code}</td><td><a href={`/certificate/${c.certificate_code}`}>View</a></td></tr>)}
    </Table></>);
}
