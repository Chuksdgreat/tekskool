import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import VideoPlayer from "@/components/VideoPlayer";
import { duration } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: { slug: string; lessonId: string } }) {
  const { user, profile } = await requireUser(`/learn/${params.slug}`);
  const sb = createClient();
  const { data: c } = await sb.from("courses").select("id, title, slug, instructor_id").eq("slug", params.slug).maybeSingle();
  if (!c) notFound();
  const { data: enr } = await sb.from("enrolments").select("id").eq("user_id", user.id).eq("course_id", c.id).is("revoked_at", null).maybeSingle();
  if (!enr && c.instructor_id !== user.id && profile.role !== "admin") redirect(`/courses/${c.slug}`);

  const [{ data: mods }, { data: lessons }, { data: done }, { data: res }] = await Promise.all([
    sb.from("course_modules").select("id, title, position").eq("course_id", c.id).order("position"),
    sb.from("lessons").select("id, module_id, title, description, duration_seconds, position").eq("course_id", c.id).order("position"),
    sb.from("lesson_progress").select("lesson_id").eq("user_id", user.id).eq("course_id", c.id).eq("completed", true),
    sb.from("lesson_resources").select("id, lesson_id, title").eq("course_id", c.id),
  ]);
  const flat = (mods || []).flatMap((m: any) => (lessons || []).filter((l: any) => l.module_id === m.id));
  const idx = flat.findIndex((l: any) => l.id === params.lessonId);
  if (idx < 0) notFound();
  const lesson = flat[idx];
  const doneSet = new Set((done || []).map((d: any) => d.lesson_id));
  const pct = flat.length ? Math.floor((doneSet.size * 100) / flat.length) : 0;
  const href = (i: number) => (flat[i] ? `/learn/${c.slug}/${flat[i].id}` : undefined);

  return (
    <div className="learn">
      <div style={{ padding: 24 }} className="stack">
        <div className="row between"><a href="/dashboard" className="small">&larr; My learning</a><span className="small muted">{c.title}</span></div>
        <VideoPlayer key={lesson.id} lessonId={lesson.id} canTrack={!!enr} completed={doneSet.has(lesson.id)} prevHref={href(idx - 1)} nextHref={href(idx + 1)} />
        <h1 style={{ fontSize: "1.5rem" }}>{lesson.title}</h1>
        <div style={{ whiteSpace: "pre-wrap" }}>{lesson.description}</div>
        {(res || []).filter((r: any) => r.lesson_id === lesson.id).length > 0 && (
          <div className="panel"><h3>Resources</h3><ul>{(res || []).filter((r: any) => r.lesson_id === lesson.id).map((r: any) => <li key={r.id}><a href={`/api/resource?id=${r.id}`}>{r.title}</a></li>)}</ul></div>
        )}
      </div>
      <aside className="curr" aria-label="Course content">
        <div style={{ padding: 16 }}><b>{pct}% complete</b><div className="bar" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div></div>
        {(mods || []).map((m: any) => (
          <div key={m.id}><h4>{m.title}</h4>
            {(lessons || []).filter((l: any) => l.module_id === m.id).map((l: any) => (
              <a key={l.id} href={`/learn/${c.slug}/${l.id}`} className={l.id === lesson.id ? "on" : ""} aria-current={l.id === lesson.id ? "page" : undefined}>
                <span aria-hidden>{doneSet.has(l.id) ? "✓" : "○"}</span><span className="grow">{l.title}</span><span className="muted">{l.duration_seconds ? duration(l.duration_seconds) : ""}</span></a>
            ))}</div>
        ))}
      </aside>
    </div>
  );
}
