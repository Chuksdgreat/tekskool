import { createClient } from "@/lib/supabase/server";
import { Notice, Pager, Table, StatusBadge, pageParams, withInstructors } from "@/components/ui";
import { ngn } from "@/lib/format";
import { reviewCourse, toggleFeatured } from "@/lib/actions/admin";
export default async function Courses({ searchParams: sp }: { searchParams: any }) {
  const sb = createClient();
  const { page, size, from, to } = pageParams(sp);
  let q = sb.from("courses").select("*", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.q) q = q.ilike("title", `%${String(sp.q).replace(/[%,()]/g, " ")}%`);
  const { data, count } = await q.range(from, to);
  const courses = await withInstructors(sb, data || []);
  return (<><h1>Courses</h1><Notice sp={sp} />
    <form className="inline-form" style={{ marginBottom: 16 }}><input name="q" defaultValue={sp.q} placeholder="Search title" aria-label="Search" />
      <select name="status" defaultValue={sp.status || ""} aria-label="Status"><option value="">All statuses</option>{["draft", "pending_review", "published", "rejected", "suspended"].map((s) => <option key={s}>{s}</option>)}</select><button className="btn sm">Filter</button></form>
    <Table head={["Course", "Instructor", "Status", "Price", "Students", "Featured", "Actions"]}>
      {courses.map((c: any) => <tr key={c.id}><td><a href={`/courses/${c.slug}`}>{c.title}</a></td><td>{c.is_platform_owned ? "TekSkool" : c.instructor?.full_name}</td><td><StatusBadge s={c.status} /></td><td>{ngn(c.price_ngn)}</td><td>{c.enrolment_count}</td>
        <td>{c.status === "published" && <form action={toggleFeatured}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="on" value={c.is_featured ? "0" : "1"} /><button className="btn ghost sm">{c.is_featured ? "Unfeature" : "Feature"}</button></form>}</td>
        <td><form action={reviewCourse} className="inline-form"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="back" value="/admin/courses" />
          {c.status === "published" && <button name="decision" value="suspend" className="btn danger sm">Suspend</button>}
          {c.status === "suspended" && <button name="decision" value="restore" className="btn sm">Restore</button>}</form></td></tr>)}
    </Table>
    <Pager page={page} total={count || 0} size={size} base="/admin/courses" params={{ q: sp.q, status: sp.status }} /></>);
}
