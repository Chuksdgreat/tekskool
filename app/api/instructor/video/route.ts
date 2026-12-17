import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createBunnyUpload, bunnyConfigured } from "@/lib/video";

/** Creates a Bunny video object and returns signed TUS credentials. The Bunny API key never reaches the browser. */
export async function POST(req: Request) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  if (!bunnyConfigured()) return NextResponse.json({ error: "Bunny Stream is not configured" }, { status: 503 });
  const { lessonId } = await req.json();
  // RLS: only the owning instructor (or an admin) can read this lesson through their own session.
  const { data: lesson } = await sb.from("lessons").select("id, title, course_id").eq("id", lessonId).single();
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  const { data: course } = await sb.from("courses").select("instructor_id").eq("id", lesson.course_id).single();
  if (!course || course.instructor_id !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const up = await createBunnyUpload(lesson.title);
  const { error } = await sb.from("lesson_videos").upsert({ lesson_id: lesson.id, course_id: lesson.course_id, provider: "bunny", video_id: up.videoId });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(up);
}
