"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";
import { go, str, num } from "./util";

export async function applyInstructor(f: FormData) {
  const { user, profile } = await requireUser("/become-instructor");
  if (profile.role !== "student") go("/become-instructor", "err", "Your account already has instructor or admin access.");
  const row = {
    user_id: user.id, headline: str(f, "headline"), expertise: str(f, "expertise"), bio: str(f, "bio"),
    experience: str(f, "experience"), portfolio_url: str(f, "portfolio_url"), course_idea: str(f, "course_idea"),
  };
  if (!row.headline || !row.expertise || row.bio.length < 50) go("/become-instructor", "err", "Complete the headline, expertise and a bio of at least 50 characters.");
  const { error } = await createClient().from("instructor_applications").insert(row);
  if (error) go("/become-instructor", "err", error.code === "23505" ? "You already have an application under review." : error.message);
  go("/become-instructor", "msg", "Application received. We'll email you after review.");
}

export async function updateProfile(f: FormData) {
  const { user } = await requireUser();
  const patch: any = { full_name: str(f, "full_name") };
  if (str(f, "avatar_url")) patch.avatar_url = str(f, "avatar_url");
  const { error } = await createClient().from("profiles").update(patch).eq("id", user.id);
  go("/dashboard/settings", error ? "err" : "msg", error ? error.message : "Profile saved.");
}

export async function submitReview(f: FormData) {
  const { user } = await requireUser();
  const courseId = str(f, "course_id"), slug = str(f, "slug");
  const rating = num(f, "rating") || 0;
  if (rating < 1 || rating > 5) go(`/courses/${slug}`, "err", "Choose a rating from 1 to 5.");
  const sb = createClient();
  const { data: existing } = await sb.from("reviews").select("id").eq("course_id", courseId).eq("user_id", user.id).maybeSingle();
  const { error } = existing
    ? await sb.from("reviews").update({ rating, comment: str(f, "comment").slice(0, 2000) }).eq("id", existing.id)
    : await sb.from("reviews").insert({ course_id: courseId, user_id: user.id, rating, comment: str(f, "comment").slice(0, 2000) });
  go(`/courses/${slug}`, error ? "err" : "msg", error ? "Only enrolled students can review this course." : "Thanks for your review.");
}

export async function reportReview(f: FormData) {
  await requireUser();
  const slug = str(f, "slug");
  await createAdminClient().from("reviews").update({ is_reported: true, report_reason: str(f, "reason").slice(0, 500) || "Reported" }).eq("id", str(f, "review_id"));
  go(`/courses/${slug}`, "msg", "Report sent to the TekSkool team.");
}
