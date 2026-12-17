import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { createCourse } from "@/lib/actions/instructor";
import { Notice } from "@/components/ui";
export default async function NewCourse({ searchParams }: { searchParams: any }) {
  await requireRole(["instructor", "admin"], "/instructor/courses/new");
  const { data: cats } = await createClient().from("categories").select("id, name").eq("is_active", true).order("name");
  return (<div className="narrow"><h1>Create a course</h1><Notice sp={searchParams} />
    <form action={createCourse} className="panel">
      <div className="field"><label htmlFor="title">Course title</label><input id="title" name="title" required minLength={5} /></div>
      <div className="field"><label htmlFor="category_id">Category</label><select id="category_id" name="category_id" defaultValue=""><option value="">Choose later</option>{(cats || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <button className="btn">Create draft</button>
    </form></div>);
}
