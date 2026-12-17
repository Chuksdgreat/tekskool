import { createClient } from "@/lib/supabase/server";
import { date } from "@/lib/format";
export const metadata = { title: "Verify a certificate" };
export default async function Verify({ searchParams }: { searchParams: any }) {
  const code = String(searchParams.code || "").trim();
  const { data } = code ? await createClient().rpc("fn_verify_certificate", { p_code: code }) : { data: null };
  const c = data?.[0];
  return (
    <div className="section"><div className="wrap narrow"><h1>Verify a certificate</h1>
      <form className="inline-form" role="search"><div className="grow"><label htmlFor="code">Certificate ID</label><input id="code" name="code" defaultValue={code} placeholder="TSK-XXXXXXXXXXXX" /></div><button className="btn">Verify</button></form>
      {code && (c ? <div className="notice ok mt"><h3>Valid certificate</h3><p style={{ margin: 0 }}><b>{c.student_name}</b> completed <b>{c.course_title}</b>, taught by {c.instructor_name}, on {date(c.issued_at)}.</p></div>
        : <div className="notice err mt">No certificate was found with that ID. Check it and try again.</div>)}
    </div></div>
  );
}
