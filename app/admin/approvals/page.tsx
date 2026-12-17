import { createClient } from "@/lib/supabase/server";
import { Notice, withInstructors } from "@/components/ui";
import { ngn, date } from "@/lib/format";
import { reviewCourse } from "@/lib/actions/admin";
export default async function Approvals({ searchParams }: { searchParams: any }) {
  const sb = createClient();
  const { data } = await sb.from("courses").select("*, categories(name)").eq("status", "pending_review").order("submitted_at");
  const courses = await withInstructors(sb, data || []);
  return (<><h1>Course approvals</h1><Notice sp={searchParams} />
    {courses.length === 0 && <p className="muted">No courses are waiting for review.</p>}
    {courses.map((c: any) => (
      <div className="panel stack" key={c.id} style={{ marginBottom: 14 }}>
        <div className="row between"><h3 style={{ margin: 0 }}>{c.title}</h3><span className="small muted">Submitted {date(c.submitted_at)}</span></div>
        <div className="small muted">By {c.instructor?.full_name} &middot; {c.categories?.name} &middot; {ngn(c.price_ngn)} &middot; {c.module_count} modules, {c.lesson_count} lessons</div>
        <p style={{ margin: 0 }}>{c.short_description}</p>
        <a href={`/courses/${c.slug}`} target="_blank">Preview the course page</a>
        <form action={reviewCourse} className="inline-form"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="back" value="/admin/approvals" />
          <div className="grow"><input name="note" placeholder="Reason (required when rejecting)" aria-label="Reason" /></div>
          <button name="decision" value="approve" className="btn sm">Approve and publish</button><button name="decision" value="reject" className="btn danger sm">Reject</button></form>
      </div>))}</>);
}
