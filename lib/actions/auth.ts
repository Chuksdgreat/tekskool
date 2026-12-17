"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/format";
import { go, safeNext, str } from "./util";

export async function signIn(f: FormData) {
  const next = safeNext(str(f, "next"));
  const { error } = await createClient().auth.signInWithPassword({ email: str(f, "email"), password: str(f, "password") });
  if (error) go(`/login?next=${encodeURIComponent(next)}`, "err", "Incorrect email or password.");
  redirect(next);
}

export async function signUp(f: FormData) {
  const next = safeNext(str(f, "next"));
  const password = str(f, "password");
  if (password.length < 8) go("/register", "err", "Use a password of at least 8 characters.");
  const { data, error } = await createClient().auth.signUp({
    email: str(f, "email"), password,
    options: { data: { full_name: str(f, "full_name") }, emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) go("/register", "err", error.message);
  if (data.session) redirect(next);
  go("/login", "msg", "Account created. Check your email to confirm it, then log in.");
}

export async function signOut() {
  await createClient().auth.signOut();
  redirect("/");
}

export async function sendReset(f: FormData) {
  await createClient().auth.resetPasswordForEmail(str(f, "email"), { redirectTo: `${siteUrl()}/auth/callback?next=/dashboard/settings` });
  go("/login", "msg", "If that email has an account, a reset link is on its way.");
}
