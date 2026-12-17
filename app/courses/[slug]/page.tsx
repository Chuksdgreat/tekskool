import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/auth";
import { Avatar, Notice, Price, Stars, StatusBadge } from "@/components/ui";
import { duration, effectivePrice, date } from "@/lib/format";
import BuyButton from "@/components/BuyButton";
import VideoPlayer from "@/components/VideoPlayer";
import { paystackEnabled } from "@/lib/payments/paystack";
import { flutterwaveEnabled } from "@/lib/payments/flutterwave";
import { submitReview, reportReview } from "@/lib/actions/student";

export async function generateMetadata({ params }: any) {
  const { data } = await createClient().from("courses").select("title, short_description").eq("slug", params.slug).maybeSingle();
  return { title: data?.title || "Course", description: data?.short_description };
}

export default async function CoursePage({ params, searchParams }: { params: { slug: string }; searchParams: any }) {
  const sb = createClient();
  const v = await getViewer();
  const { data: c } = await sb.from("courses").select("*, categories(name, slug)").eq("slug", params.slug).maybeSingle();
  if (!c) notFound();   // RLS hides unpublished courses from everyone except the owner, enrolled students and admins
  const [{ data: instr }, { data: mods }, { data: lessons }, { data: reviews }] = await Promise.all([
    sb.from("course_instructors").select("*").eq("id", c.instructor_id).maybeSingle(),
    sb.from("course_modules").select("*").eq("course_id", c.id).order("position"),
    sb.from("lessons").select("id, module_id, title, duration_seconds, is_free_preview, position").eq("course_id", c.id).order("position"),
    sb.from("reviews").select("id, rating, comment, user_id, created_at").eq("course_id", c.id).eq("is_hidden", false).order("created_at", { ascending: false }).limit(20),
  ]);
  const { data: enr } = v ? await sb.from("enrolments").select("id").eq("user_id", v.user.id).eq("course_id", c.id).is("revoked_at", null).maybeSingle() : { data: null };
  const isOwner = v?.user.id === c.instructor_id;
  const enrolled = !!enr || isOwner || v?.profile.role === "admin";
  const myReview = (reviews || []).find((r: any) => r.user_id === v?.user.id);
  const providers = [paystackEnabled() && "paystack", flutterwaveEnabled() && "flutterwave"].filter(Boolean) as string[];

  return (
    <div className="section"><div className="wrap">
      <Notice sp={searchParams} />
      {c.status !== "published" && <div className="notice">Preview. This course is <StatusBadge s={c.status} /> and not visible to the public.{c.rejection_reason && <> Reason: {c.rejection_reason}</>}</div>}
      <div className="two-col">
        <div className="stack">
          {c.categories && <a href={`/courses?category=${c.categories.slug}`} className="small">{c.categories.name}</a>}
          <h1>{c.title}</h1>
          <p style={{ fontSize: "1.1rem" }} className="muted">{c.short_description}</p>
          <div className="row"><Stars value={c.rating_avg} count={c.rating_count} /><span className="small muted">{c.enrolment_count} student{c.enrolment_count === 1 ? "" : "s"}</span><span className="small muted">Level: {c.level}</span></div>
          {instr && <a href={`/instructors/${instr.id}`} className="row"><Avatar name={instr.full_name} url={instr.avatar_url} /><span>Taught by <b>{instr.full_name}</b></span></a>}
          {c.preview_video_id && <VideoPlayer previewCourse={c.id} canTrack={false} completed={false} onlyPlayer />}

          {c.objectives?.length > 0 && <><h2>What you'll learn</h2><ul className="checks">{c.objectives.map((o: string, i: number) => <li key={i}>{o}</li>)}</ul></>}
          <h2>Description</h2><div style={{ whiteSpace: "pre-wrap" }}>{c.description}</div>
          {c.requirements?.length > 0 && <><h2>Requirements</h2><ul>{c.requirements.map((o: string, i: number) => <li key={i}>{o}</li>)}</ul></>}
          {c.target_audience?.length > 0 && <><h2>Who this course is for</h2><ul>{c.target_audience.map((o: string, i: number) => <li key={i}>{o}</li>)}</ul></>}

          <h2>Curriculum</h2>
          <p className="small muted">{c.module_count} modules, {c.lesson_count} lessons{c.duration_seconds ? `, ${duration(c.duration_seconds)} total` : ""}</p>
          {(mods || []).map((m: any) => (
            <details className="mod" key={m.id} open>
              <summary>{m.title}</summary>
              {(lessons || []).filter((l: any) => l.module_id === m.id).map((l: any) => (
                <div className="lesson-row" key={l.id}>
                  <span>{l.title} {l.is_free_preview && <span className="badge">Free preview</span>}</span>
                  <span className="muted">{l.duration_seconds ? duration(l.duration_seconds) : ""}</span>
                </div>
              ))}
            </details>
          ))}

          <h2>Student reviews</h2>
          {(reviews || []).length === 0 && <p className="muted">No reviews yet.</p>}
          {(reviews || []).map((r: any) => (
            <div key={r.id} className="panel"><Stars value={r.rating} /><p style={{ margin: "6px 0" }}>{r.comment}</p>
              <div className="row small muted">{date(r.created_at)}
                {v && r.user_id !== v.user.id && <form action={reportReview} className="inline-form"><input type="hidden" name="review_id" value={r.id} /><input type="hidden" name="slug" value={c.slug} /><input type="hidden" name="reason" value="Reported by a user" /><button className="btn ghost sm">Report</button></form>}</div></div>
          ))}
          {enr && !isOwner && (
            <form action={submitReview} className="panel stack">
              <h3>{myReview ? "Update your review" : "Review this course"}</h3>
              <input type="hidden" name="course_id" value={c.id} /><input type="hidden" name="slug" value={c.slug} />
              <div className="field"><label htmlFor="rating">Rating</label><select id="rating" name="rating" defaultValue={myReview?.rating || 5}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}</select></div>
              <div className="field"><label htmlFor="comment">Your review</label><textarea id="comment" name="comment" defaultValue={myReview?.comment} /></div>
              <button className="btn">Save review</button>
            </form>
          )}
        </div>

        <aside className="panel sticky stack">
          <div className="thumb" style={{ borderRadius: 10 }}>{c.thumbnail_url ? <img src={c.thumbnail_url} alt="" /> : c.title}</div>
          <Price c={c} />
          {enrolled ? <a className="btn block" href={`/learn/${c.slug}`}>{isOwner ? "Preview lessons" : "Go to course"}</a>
            : c.status === "published" ? <BuyButton courseId={c.id} price={effectivePrice(c)} providers={providers} loggedIn={!!v} /> : null}
          <ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
            <li>{c.lesson_count} on-demand lessons</li><li>Resources you can download</li>{c.certificate_enabled && <li>Certificate on completion</li>}<li>Access on phone, tablet and laptop</li>
          </ul>
        </aside>
      </div>
    </div></div>
  );
}
