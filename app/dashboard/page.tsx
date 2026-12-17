import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { Notice } from "@/components/ui";
import { date } from "@/lib/format";

export const metadata = { title: "My learning" };

export default async function Dashboard({ searchParams }: { searchParams: any }) {
  const { user, profile } = await requireUser();
  const sb = createClient();
  const [{ data: enr }, { data: prog }] = await Promise.all([
    sb.from("enrolments").select("id, created_at, last_accessed_at, completed_at, course_id, courses(id, title, slug, thumbnail_url, lesson_count)").eq("user_id", user.id).is("revoked_at", null).order("last_accessed_at", { ascending: false, nullsFirst: false }),
    sb.from("lesson_progress").select("course_id").eq("user_id", user.id).eq("completed", true),
  ]);
  const done = new Map<string, number>();
  (prog || []).forEach((p: any) => done.set(p.course_id, (done.get(p.course_id) || 0) + 1));
  const rows = (enr || []).map((e: any) => ({ ...e, pct: e.courses?.lesson_count ? Math.min(100, Math.floor(((done.get(e.course_id) || 0) * 100) / e.courses.lesson_count)) : 0 }));
  const recent = rows.filter((r) => r.last_accessed_at).slice(0, 3);
  const inProgress = rows.filter((r) => !r.completed_at && r.pct < 100);
  const completed = rows.filter((r) => r.completed_at);

  const Card = ({ r }: any) => (
    <a className="card" href={`/learn/${r.courses.slug}`}>
      <div className="thumb">{r.courses.thumbnail_url ? <img src={r.courses.thumbnail_url} alt="" /> : r.courses.title}</div>
      <div className="body"><h3 style={{ margin: 0 }}>{r.courses.title}</h3>
        <div className="bar" role="progressbar" aria-valuenow={r.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${r.pct}%` }} /></div>
        <span className="small muted">{r.pct}% complete{r.last_accessed_at ? `, last visited ${date(r.last_accessed_at)}` : ""}</span></div></a>
  );
  return (
    <>
      <h1>Welcome{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}</h1>
      <Notice sp={searchParams} />
      {rows.length === 0 ? <div className="panel"><h3>You have no courses yet</h3><p className="muted">Pick a course and it will show up here.</p><a className="btn" href="/courses">Browse courses</a></div> : (
        <>
          {recent.length > 0 && <><h2>Recently accessed</h2><div className="cards">{recent.map((r) => <Card key={r.id} r={r} />)}</div></>}
          <h2 className="mt">In progress</h2>
          {inProgress.length ? <div className="cards">{inProgress.map((r) => <Card key={r.id} r={r} />)}</div> : <p className="muted">Nothing in progress.</p>}
          <h2 className="mt">Completed</h2>
          {completed.length ? <div className="cards">{completed.map((r) => <Card key={r.id} r={r} />)}</div> : <p className="muted">No completed courses yet.</p>}
        </>
      )}
    </>
  );
}
