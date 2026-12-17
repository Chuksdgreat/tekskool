import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Notice, StatusBadge } from "@/components/ui";
import Uploader from "@/components/Uploader";
import VideoUploader from "@/components/VideoUploader";
import * as A from "@/lib/actions/instructor";

const Hidden = ({ course, extra }: { course: string; extra?: Record<string, string> }) => (
  <><input type="hidden" name="course_id" value={course} />{Object.entries(extra || {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>
);

export default async function Editor({ params, searchParams }: { params: { id: string }; searchParams: any }) {
  const { user } = await requireRole(["instructor", "admin"], `/instructor/courses/${params.id}`);
  const sb = createClient();
  const { data: c } = await sb.from("courses").select("*").eq("id", params.id).eq("instructor_id", user.id).maybeSingle();
  if (!c) notFound();
  const [{ data: cats }, { data: mods }, { data: lessons }, { data: vids }, { data: res }] = await Promise.all([
    sb.from("categories").select("id, name").eq("is_active", true).order("name"),
    sb.from("course_modules").select("*").eq("course_id", c.id).order("position"),
    sb.from("lessons").select("*").eq("course_id", c.id).order("position"),
    sb.from("lesson_videos").select("lesson_id, provider, video_id").eq("course_id", c.id),
    sb.from("lesson_resources").select("id, lesson_id, title").eq("course_id", c.id),
  ]);
  const vid = new Map((vids || []).map((v: any) => [v.lesson_id, v]));
  const locked = c.status === "pending_review" || c.status === "suspended";

  return (<div className="stack">
    <div className="row between"><h1 style={{ margin: 0 }}>{c.title}</h1><StatusBadge s={c.status} /></div>
    <Notice sp={searchParams} />
    {c.status === "rejected" && <div className="notice err">Not approved: {c.rejection_reason}. Update the course and submit it again.</div>}
    {c.status === "pending_review" && <div className="notice">Submitted. An administrator is reviewing this course.</div>}
    <div className="row"><a className="btn ghost sm" href={`/courses/${c.slug}`}>Preview course page</a>
      {["draft", "rejected"].includes(c.status) && <form action={A.submitCourse}><input type="hidden" name="id" value={c.id} /><button className="btn sm">Submit for approval</button></form>}</div>

    <form action={A.updateCourse} className="panel">
      <h2>Course details</h2><input type="hidden" name="id" value={c.id} />
      <div className="field"><label htmlFor="title">Title</label><input id="title" name="title" defaultValue={c.title} required /></div>
      <div className="field"><label htmlFor="short_description">Short description</label><input id="short_description" name="short_description" maxLength={200} defaultValue={c.short_description} /></div>
      <div className="field"><label htmlFor="description">Full description</label><textarea id="description" name="description" rows={8} defaultValue={c.description} /></div>
      <div className="grid2">
        <div className="field"><label htmlFor="category_id">Category</label><select id="category_id" name="category_id" defaultValue={c.category_id || ""}><option value="">Select</option>{(cats || []).map((k: any) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></div>
        <div className="field"><label htmlFor="level">Level</label><select id="level" name="level" defaultValue={c.level}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="all">All levels</option></select></div>
        <div className="field"><label htmlFor="price_ngn">Price (NGN)</label><input id="price_ngn" name="price_ngn" type="number" min={0} step="100" defaultValue={c.price_ngn} /></div>
        <div className="field"><label htmlFor="discount_price_ngn">Discount price (NGN, optional)</label><input id="discount_price_ngn" name="discount_price_ngn" type="number" min={0} step="100" defaultValue={c.discount_price_ngn ?? ""} /></div>
      </div>
      <div className="field"><label htmlFor="objectives">Learning objectives (one per line)</label><textarea id="objectives" name="objectives" defaultValue={(c.objectives || []).join("\n")} /></div>
      <div className="grid2">
        <div className="field"><label htmlFor="requirements">Requirements (one per line)</label><textarea id="requirements" name="requirements" defaultValue={(c.requirements || []).join("\n")} /></div>
        <div className="field"><label htmlFor="target_audience">Target audience (one per line)</label><textarea id="target_audience" name="target_audience" defaultValue={(c.target_audience || []).join("\n")} /></div>
      </div>
      <Uploader bucket="thumbnails" name="thumbnail_url" accept="image/*" label={c.thumbnail_url ? "Replace thumbnail" : "Course thumbnail (16:9 works best)"} />
      {c.thumbnail_url && <img src={c.thumbnail_url} alt="Current thumbnail" style={{ maxWidth: 240, borderRadius: 8, marginBottom: 16 }} />}
      <div className="grid2">
        <div className="field"><label htmlFor="preview_provider">Preview video host</label><select id="preview_provider" name="preview_provider" defaultValue={c.preview_provider || "bunny"}><option value="bunny">Bunny Stream</option><option value="cloudflare">Cloudflare Stream</option></select></div>
        <div className="field"><label htmlFor="preview_video_id">Preview video ID (optional)</label><input id="preview_video_id" name="preview_video_id" defaultValue={c.preview_video_id || ""} /></div>
      </div>
      <div className="field"><label><input type="checkbox" name="certificate_enabled" defaultChecked={c.certificate_enabled} style={{ width: "auto", marginRight: 8 }} />Issue a certificate on completion</label></div>
      <button className="btn" disabled={c.status === "suspended"}>Save draft</button>
    </form>

    <div className="panel">
      <h2>Curriculum</h2>
      {(mods || []).map((m: any) => (
        <details className="mod" key={m.id} open>
          <summary>{m.title}</summary>
          <div style={{ padding: 16 }} className="stack">
            <div className="row">
              <form action={A.renameModule} className="inline-form"><Hidden course={c.id} extra={{ id: m.id }} /><input name="title" defaultValue={m.title} aria-label="Module title" /><button className="btn ghost sm">Rename</button></form>
              {["up", "down"].map((d) => <form key={d} action={A.moveModule}><Hidden course={c.id} extra={{ id: m.id, dir: d }} /><button className="btn ghost sm">{d === "up" ? "Move up" : "Move down"}</button></form>)}
              <form action={A.deleteModule}><Hidden course={c.id} extra={{ id: m.id }} /><button className="btn danger sm">Delete module</button></form>
            </div>
            {(lessons || []).filter((l: any) => l.module_id === m.id).map((l: any) => {
              const v: any = vid.get(l.id);
              return (
                <details key={l.id} className="mod"><summary>{l.title} {v ? <span className="badge ok">Video attached</span> : <span className="badge warn">No video</span>}</summary>
                  <div style={{ padding: 16 }} className="stack">
                    <form action={A.updateLesson}><Hidden course={c.id} extra={{ id: l.id }} />
                      <div className="field"><label>Lesson title</label><input name="title" defaultValue={l.title} required /></div>
                      <div className="field"><label>Lesson description</label><textarea name="description" defaultValue={l.description} /></div>
                      <div className="field"><label><input type="checkbox" name="is_free_preview" defaultChecked={l.is_free_preview} style={{ width: "auto", marginRight: 8 }} />Free preview lesson</label></div>
                      <button className="btn sm">Save lesson</button></form>
                    <h3>Video</h3>
                    <VideoUploader lessonId={l.id} />
                    <form action={A.setLessonVideo} className="inline-form"><Hidden course={c.id} extra={{ lesson_id: l.id }} />
                      <div><label className="small">Or use an existing video ID</label><input name="video_id" defaultValue={v?.video_id || ""} /></div>
                      <select name="provider" defaultValue={v?.provider || "bunny"} aria-label="Host"><option value="bunny">Bunny Stream</option><option value="cloudflare">Cloudflare Stream</option></select>
                      <button className="btn ghost sm">Save video ID</button></form>
                    <h3>Resources</h3>
                    <ul>{(res || []).filter((r: any) => r.lesson_id === l.id).map((r: any) => <li key={r.id}>{r.title} <form action={A.deleteResource} style={{ display: "inline" }}><Hidden course={c.id} extra={{ id: r.id }} /><button className="btn ghost sm">Remove</button></form></li>)}</ul>
                    <form action={A.addResource}><Hidden course={c.id} extra={{ lesson_id: l.id }} />
                      <div className="field"><label>Resource name</label><input name="title" placeholder="e.g. Practice workbook" /></div>
                      <Uploader bucket="resources" name="file_path" label="File (PDF, XLSX, ZIP...)" /><button className="btn ghost sm">Add resource</button></form>
                    <div className="row">
                      {["up", "down"].map((d) => <form key={d} action={A.moveLesson}><Hidden course={c.id} extra={{ id: l.id, module_id: m.id, dir: d }} /><button className="btn ghost sm">{d === "up" ? "Move up" : "Move down"}</button></form>)}
                      <form action={A.deleteLesson}><Hidden course={c.id} extra={{ id: l.id }} /><button className="btn danger sm">Delete lesson</button></form>
                    </div>
                  </div></details>);
            })}
            <form action={A.addLesson} className="inline-form"><Hidden course={c.id} extra={{ module_id: m.id }} /><input name="title" placeholder="New lesson title" aria-label="New lesson title" required /><button className="btn ghost sm">Add lesson</button></form>
          </div></details>
      ))}
      <form action={A.addModule} className="inline-form"><Hidden course={c.id} /><input name="title" placeholder="New module title" aria-label="New module title" required /><button className="btn sm" disabled={locked}>Add module</button></form>
    </div>
  </div>);
}
