import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";

export default async function LearnIndex({ params }: { params: { slug: string } }) {
  const { user, profile } = await requireUser(`/learn/${params.slug}`);
  const sb = createClient();
  const { data: c } = await sb.from("courses").select("id, slug, instructor_id").eq("slug", params.slug).maybeSingle();
  if (!c) notFound();
  const { data: enr } = await sb.from("enrolments").select("last_lesson_id").eq("user_id", user.id).eq("course_id", c.id).is("revoked_at", null).maybeSingle();
  if (!enr && c.instructor_id !== user.id && profile.role !== "admin") redirect(`/courses/${c.slug}?err=${encodeURIComponent("Buy this course to start learning.")}`);
  const { data: lessons } = await sb.from("lessons").select("id, position, course_modules(position)").eq("course_id", c.id);
  const ordered = (lessons || []).sort((a: any, b: any) => (a.course_modules?.position - b.course_modules?.position) || (a.position - b.position));
  if (!ordered.length) redirect(`/courses/${c.slug}?err=${encodeURIComponent("This course has no lessons yet.")}`);
  const { data: done } = await sb.from("lesson_progress").select("lesson_id").eq("user_id", user.id).eq("course_id", c.id).eq("completed", true);
  const doneSet = new Set((done || []).map((d: any) => d.lesson_id));
  const resume = enr?.last_lesson_id && ordered.find((l: any) => l.id === enr.last_lesson_id) ? enr.last_lesson_id : (ordered.find((l: any) => !doneSet.has(l.id)) || ordered[0]).id;
  redirect(`/learn/${c.slug}/${resume}`);
}
