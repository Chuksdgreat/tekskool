import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Table } from "@/components/ui";
import { date } from "@/lib/format";
export default async function Students() {
  await requireRole("instructor", "/instructor/students");
  const { data } = await createClient().rpc("fn_instructor_enrolments");
  return (<><h1>Student enrolments</h1><p className="muted small">Student contact details are not shared with instructors.</p>
    <Table head={["Enrolled", "Student", "Course", "Progress"]} empty="No enrolments yet.">
      {(data || []).map((r: any, i: number) => <tr key={i}><td>{date(r.enrolled_at)}</td><td>{r.student_name}</td><td>{r.course_title}</td><td>{r.progress_pct}%</td></tr>)}
    </Table></>);
}
