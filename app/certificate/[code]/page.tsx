import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LogoMark } from "@/components/Logo";
import { date } from "@/lib/format";
import PrintButton from "@/components/PrintButton";

export default async function Certificate({ params }: { params: { code: string } }) {
  const { data } = await createClient().rpc("fn_verify_certificate", { p_code: params.code });
  const c = data?.[0];
  if (!c) notFound();
  return (
    <div className="wrap">
      <div className="cert">
        <LogoMark size={56} />
        <h1>Certificate of Completion</h1>
        <p>This certifies that</p>
        <div className="name">{c.student_name}</div>
        <p>has successfully completed the course</p>
        <h2>{c.course_title}</h2>
        <p>Instructor: {c.instructor_name}<br />Completed on {date(c.issued_at)}</p>
        <p className="small muted">Certificate ID: <b>{c.certificate_code}</b><br />Verify at tekskool.com/verify-certificate</p>
        <p><b>TekSkool</b> &middot; Learn. Teach. Earn.</p>
      </div>
      <div className="row noprint" style={{ justifyContent: "center", paddingBottom: 40 }}><PrintButton /></div>
    </div>
  );
}
