import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui";
export const metadata = { title: "Instructors" };
export default async function Instructors() {
  const sb = createClient();
  const { data: cs } = await sb.from("courses").select("instructor_id").eq("status", "published");
  const counts = new Map<string, number>();
  (cs || []).forEach((c: any) => counts.set(c.instructor_id, (counts.get(c.instructor_id) || 0) + 1));
  const ids = [...counts.keys()];
  const { data } = ids.length ? await sb.from("course_instructors").select("*").in("id", ids) : { data: [] as any[] };
  return (
    <div className="section"><div className="wrap"><h1>Our instructors</h1>
      {!data?.length && <p className="muted">Instructors will appear here as soon as their first course is published.</p>}
      <div className="cards">{(data || []).map((i: any) => (
        <a key={i.id} className="card" href={`/instructors/${i.id}`}><div className="body" style={{ gap: 10 }}>
          <Avatar name={i.full_name} url={i.avatar_url} /><h3 style={{ margin: 0 }}>{i.full_name}</h3><span className="small muted">{i.headline}</span>
          <span className="small">{counts.get(i.id)} course{counts.get(i.id) === 1 ? "" : "s"}</span></div></a>
      ))}</div></div></div>
  );
}
