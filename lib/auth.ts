import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "student" | "instructor" | "admin";

export async function getViewer() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return profile ? { user, profile } : null;
}

/** Any signed-in, non-suspended user. */
export async function requireUser(next = "/dashboard") {
  const v = await getViewer();
  if (!v) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (v.profile.is_suspended) redirect("/login?error=suspended");
  return v;
}

/** Role gate. The database enforces the same rules through RLS; this is for UX and defence in depth. */
export async function requireRole(roles: Role | Role[], next = "/dashboard") {
  const v = await requireUser(next);
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(v.profile.role)) redirect("/dashboard");
  if (v.profile.role === "instructor") {
    const supabase = createClient();
    const { data: ip } = await supabase.from("instructor_profiles").select("is_suspended").eq("user_id", v.user.id).single();
    if (!ip || ip.is_suspended) redirect("/dashboard?err=Your instructor account is not active");
  }
  return v;
}
