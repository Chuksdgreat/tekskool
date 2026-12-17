import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Table, StatusBadge, Notice } from "@/components/ui";
import { ngn } from "@/lib/format";
import { createCategoryInstructor } from "@/lib/actions/instructor";
export default async function Courses({ searchParams }: { searchParams: any }) {
  const { user, profile } = await requireRole(["instructor", "admin"], "/instructor/courses");
  const { data } = await createClient().from("courses").select("*").eq("instructor_id", user.id).order("created_at", { ascending: false });
  return (<>
    <div className="row between"><h1>My courses</h1><a className="btn" href="/instructor/courses/new">New course</a></div><Notice sp={searchParams} />
    <Table head={["Course", "Status", "Price", "Students", "Rating", ""]} empty="You have not created a course yet.">
      {(data || []).map((c: any) => <tr key={c.id}><td><b>{c.title}</b></td><td><StatusBadge s={c.status} /></td><td>{ngn(c.price_ngn)}</td><td>{c.enrolment_count}</td><td>{Number(c.rating_avg).toFixed(1)} ({c.rating_count})</td><td><a href={`/instructor/courses/${c.id}`}>Manage</a></td></tr>)}
    </Table>
    {profile.role === "instructor" && <form action={createCategoryInstructor} className="inline-form mt"><div><label htmlFor="cn">Need a new category?</label><input id="cn" name="name" placeholder="Category name" required /></div><button className="btn ghost sm">Create category</button></form>}
  </>);
}
