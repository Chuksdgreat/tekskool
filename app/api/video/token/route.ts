import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { signedEmbedUrl } from "@/lib/video";

const noStore = { "Cache-Control": "no-store" };

/** Issues a short-lived signed player URL ONLY after the caller's access has been checked server-side. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const lessonId = u.searchParams.get("lessonId"), previewCourse = u.searchParams.get("previewCourse");
  const { data: { user } } = await createClient().auth.getUser();
  const admin = createAdminClient();

  let provider: any, videoId: string | undefined, courseId: string, startAt = 0;

  if (previewCourse) {
    const { data: c } = await admin.from("courses").select("id, status, instructor_id, preview_provider, preview_video_id").eq("id", previewCourse).single();
    const owner = user && c && c.instructor_id === user.id;
    if (!c || !c.preview_video_id || (c.status !== "published" && !owner)) return NextResponse.json({ error: "Not available" }, { status: 404, headers: noStore });
    provider = c.preview_provider; videoId = c.preview_video_id;
  } else if (lessonId) {
    const { data: l } = await admin.from("lessons").select("id, course_id, is_free_preview, courses(status, instructor_id)").eq("id", lessonId).single();
    if (!l) return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
    courseId = l.course_id;
    const course: any = l.courses;
    let allowed = l.is_free_preview && course.status === "published";
    if (!allowed && user) {
      const [{ data: prof }, { data: enr }] = await Promise.all([
        admin.from("profiles").select("role, is_suspended").eq("id", user.id).single(),
        admin.from("enrolments").select("id").eq("user_id", user.id).eq("course_id", courseId).is("revoked_at", null).maybeSingle(),
      ]);
      allowed = !!prof && !prof.is_suspended && (prof.role === "admin" || course.instructor_id === user.id || (!!enr && course.status !== "suspended"));
      if (allowed && user) {
        const { data: p } = await admin.from("lesson_progress").select("position_seconds, completed").eq("user_id", user.id).eq("lesson_id", lessonId).maybeSingle();
        if (p && !p.completed) startAt = p.position_seconds;
      }
    }
    if (!allowed) return NextResponse.json({ error: "You do not have access to this lesson" }, { status: 403, headers: noStore });
    const { data: v } = await admin.from("lesson_videos").select("provider, video_id").eq("lesson_id", lessonId).maybeSingle();
    if (!v) return NextResponse.json({ error: "No video attached to this lesson yet" }, { status: 404, headers: noStore });
    provider = v.provider; videoId = v.video_id;
  } else return NextResponse.json({ error: "Bad request" }, { status: 400, headers: noStore });

  try {
    return NextResponse.json({ provider, embedUrl: signedEmbedUrl(provider, videoId!), startAt }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Video hosting is not configured" }, { status: 503, headers: noStore });
  }
}
