"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { slugify, lines } from "@/lib/format";
import { bunnyVideoLength } from "@/lib/video";
import { go, str, num } from "./util";

const ROLES = ["instructor", "admin"] as const;
const edit = (id: string) => `/instructor/courses/${id}`;
const rand = () => Math.random().toString(36).slice(2, 6);

export async function createCourse(f: FormData) {
  const { user } = await requireRole([...ROLES]);
  const title = str(f, "title");
  if (title.length < 5) go("/instructor/courses/new", "err", "Give the course a title of at least 5 characters.");
  const { data, error } = await createClient().from("courses")
    .insert({ instructor_id: user.id, title, slug: `${slugify(title)}-${rand()}`, category_id: str(f, "category_id") || null })
    .select("id").single();
  if (error) go("/instructor/courses/new", "err", error.message);
  go(edit(data!.id), "msg", "Draft created. Add details and your curriculum.");
}

export async function updateCourse(f: FormData) {
  await requireRole([...ROLES]);
  const id = str(f, "id");
  const price = num(f, "price_ngn") ?? 0, disc = num(f, "discount_price_ngn");
  if (price < 0 || (disc != null && (disc < 0 || disc >= price))) go(edit(id), "err", "Discount price must be lower than the price.");
  const patch: any = {
    title: str(f, "title"), short_description: str(f, "short_description").slice(0, 200), description: str(f, "description"),
    category_id: str(f, "category_id") || null, level: str(f, "level") || "beginner", price_ngn: price, discount_price_ngn: disc,
    objectives: lines(f.get("objectives")), requirements: lines(f.get("requirements")), target_audience: lines(f.get("target_audience")),
    certificate_enabled: f.get("certificate_enabled") === "on",
    preview_provider: str(f, "preview_video_id") ? str(f, "preview_provider") || "bunny" : null,
    preview_video_id: str(f, "preview_video_id") || null,
  };
  if (str(f, "thumbnail_url")) patch.thumbnail_url = str(f, "thumbnail_url");
  const { error } = await createClient().from("courses").update(patch).eq("id", id);
  go(edit(id), error ? "err" : "msg", error ? error.message : "Course saved.");
}

export async function addModule(f: FormData) {
  await requireRole([...ROLES]);
  const sb = createClient(), id = str(f, "course_id");
  const { count } = await sb.from("course_modules").select("*", { count: "exact", head: true }).eq("course_id", id);
  const { error } = await sb.from("course_modules").insert({ course_id: id, title: str(f, "title") || "Untitled module", position: count ?? 0 });
  go(edit(id), error ? "err" : "msg", error ? error.message : "Module added.");
}

export async function renameModule(f: FormData) {
  await requireRole([...ROLES]);
  await createClient().from("course_modules").update({ title: str(f, "title") }).eq("id", str(f, "id"));
  go(edit(str(f, "course_id")), "msg", "Module renamed.");
}

export async function deleteModule(f: FormData) {
  await requireRole([...ROLES]);
  await createClient().from("course_modules").delete().eq("id", str(f, "id"));
  go(edit(str(f, "course_id")), "msg", "Module deleted.");
}

async function swap(table: "course_modules" | "lessons", id: string, dir: string, scope: { col: string; val: string }) {
  const sb = createClient();
  const { data } = await sb.from(table).select("id, position").eq(scope.col, scope.val).order("position").order("created_at");
  const list = data || [];
  const i = list.findIndex((x: any) => x.id === id), j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await Promise.all(list.map((x: any, idx: number) => sb.from(table).update({ position: idx }).eq("id", x.id)));
}

export async function moveModule(f: FormData) {
  await requireRole([...ROLES]);
  await swap("course_modules", str(f, "id"), str(f, "dir"), { col: "course_id", val: str(f, "course_id") });
  go(edit(str(f, "course_id")), "msg", "Order updated.");
}

export async function moveLesson(f: FormData) {
  await requireRole([...ROLES]);
  await swap("lessons", str(f, "id"), str(f, "dir"), { col: "module_id", val: str(f, "module_id") });
  go(edit(str(f, "course_id")), "msg", "Order updated.");
}

export async function addLesson(f: FormData) {
  await requireRole([...ROLES]);
  const sb = createClient(), course = str(f, "course_id"), mod = str(f, "module_id");
  const { count } = await sb.from("lessons").select("*", { count: "exact", head: true }).eq("module_id", mod);
  const { error } = await sb.from("lessons").insert({ module_id: mod, course_id: course, title: str(f, "title") || "Untitled lesson", position: count ?? 0 });
  go(edit(course), error ? "err" : "msg", error ? error.message : "Lesson added. Open it to attach a video.");
}

export async function updateLesson(f: FormData) {
  await requireRole([...ROLES]);
  const sb = createClient(), id = str(f, "id"), course = str(f, "course_id");
  const { error } = await sb.from("lessons").update({
    title: str(f, "title"), description: str(f, "description"), is_free_preview: f.get("is_free_preview") === "on",
  }).eq("id", id);
  go(edit(course), error ? "err" : "msg", error ? error.message : "Lesson saved.");
}

export async function deleteLesson(f: FormData) {
  await requireRole([...ROLES]);
  await createClient().from("lessons").delete().eq("id", str(f, "id"));
  go(edit(str(f, "course_id")), "msg", "Lesson deleted.");
}

/** Attach an already-hosted video by id (Bunny/Cloudflare). Bunny uploads from the browser use the upload API route. */
export async function setLessonVideo(f: FormData) {
  await requireRole([...ROLES]);
  const course = str(f, "course_id"), lesson = str(f, "lesson_id"), vid = str(f, "video_id");
  const sb = createClient();
  const { error } = vid
    ? await sb.from("lesson_videos").upsert({ lesson_id: lesson, course_id: course, provider: str(f, "provider") || "bunny", video_id: vid })
    : await sb.from("lesson_videos").delete().eq("lesson_id", lesson);
  go(edit(course), error ? "err" : "msg", error ? error.message : vid ? "Video attached." : "Video removed.");
}

export async function addResource(f: FormData) {
  await requireRole([...ROLES]);
  const course = str(f, "course_id");
  if (!str(f, "file_path")) go(edit(course), "err", "Choose a file first.");
  const { error } = await createClient().from("lesson_resources").insert({
    lesson_id: str(f, "lesson_id"), course_id: course, title: str(f, "title") || "Resource", file_path: str(f, "file_path"),
  });
  go(edit(course), error ? "err" : "msg", error ? error.message : "Resource added.");
}

export async function deleteResource(f: FormData) {
  await requireRole([...ROLES]);
  await createClient().from("lesson_resources").delete().eq("id", str(f, "id"));
  go(edit(str(f, "course_id")), "msg", "Resource removed.");
}

export async function submitCourse(f: FormData) {
  const { user } = await requireRole([...ROLES]);
  const id = str(f, "id"), sb = createClient();
  // Sync Bunny video durations before review (they are only known after encoding).
  const { data: vids } = await sb.from("lesson_videos").select("lesson_id, video_id, provider").eq("course_id", id);
  const { data: ls } = await sb.from("lessons").select("id, duration_seconds").eq("course_id", id);
  const dur = new Map((ls || []).map((l: any) => [l.id, l.duration_seconds]));
  for (const v of vids || []) {
    if (v.provider === "bunny" && !dur.get(v.lesson_id) && process.env.BUNNY_STREAM_API_KEY) {
      const len = await bunnyVideoLength(v.video_id);
      if (len) await sb.from("lessons").update({ duration_seconds: len }).eq("id", v.lesson_id);
    }
  }
  const { error } = await sb.rpc("fn_submit_course", { p_course: id });
  if (!error) await createAdminClient().rpc("log_activity", { p_actor: user.id, p_action: "course_submit_ui", p_type: "course", p_id: id, p_meta: null });
  go(edit(id), error ? "err" : "msg", error ? error.message : "Submitted. An administrator will review your course.");
}

export async function savePayout(f: FormData) {
  const { user } = await requireRole("instructor");
  const { error } = await createClient().from("instructor_payout_details").upsert({
    user_id: user.id, bank_name: str(f, "bank_name"), account_name: str(f, "account_name"),
    account_number: str(f, "account_number").replace(/\s/g, ""), updated_at: new Date().toISOString(),
  });
  go("/instructor/settings", error ? "err" : "msg", error ? error.message : "Payout details saved.");
}

export async function saveInstructorProfile(f: FormData) {
  const { user } = await requireRole("instructor");
  const sb = createClient();
  const { error } = await sb.from("instructor_profiles").update({
    headline: str(f, "headline"), bio: str(f, "bio"), website: str(f, "website") || null,
    expertise: str(f, "expertise").split(",").map((x) => x.trim()).filter(Boolean),
  }).eq("user_id", user.id);
  const patch: any = { full_name: str(f, "full_name") };
  if (str(f, "avatar_url")) patch.avatar_url = str(f, "avatar_url");
  await sb.from("profiles").update(patch).eq("id", user.id);
  go("/instructor/settings", error ? "err" : "msg", error ? error.message : "Profile saved.");
}

export async function requestWithdrawal(f: FormData) {
  await requireRole("instructor");
  const { error } = await createClient().rpc("fn_request_withdrawal", { p_amount: num(f, "amount") ?? 0 });
  go("/instructor/withdrawals", error ? "err" : "msg", error ? error.message : "Withdrawal requested. It will be reviewed by an administrator.");
}

export async function createCoupon(f: FormData) {
  const { user } = await requireRole("instructor");
  const { error } = await createClient().from("coupons").insert({
    code: str(f, "code").toUpperCase(), discount_type: str(f, "discount_type"), value: num(f, "value"),
    course_id: str(f, "course_id") || null, instructor_id: user.id, created_by: user.id,
    max_redemptions: num(f, "max_redemptions"), expires_at: str(f, "expires_at") || null,
  });
  go("/instructor/coupons", error ? "err" : "msg", error ? (error.code === "23505" ? "That code already exists." : error.message) : "Coupon created.");
}

export async function toggleCoupon(f: FormData) {
  await requireRole("instructor");
  await createClient().from("coupons").update({ is_active: f.get("active") === "1" }).eq("id", str(f, "id"));
  go("/instructor/coupons", "msg", "Coupon updated.");
}

export async function createCategoryInstructor(f: FormData) {
  const { user } = await requireRole("instructor");
  const name = str(f, "name");
  const { error } = await createClient().from("categories").insert({ name, slug: slugify(name), created_by: user.id });
  go("/instructor/courses", error ? "err" : "msg", error ? "That category already exists or is invalid." : "Category created.");
}
