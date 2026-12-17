"use server";
import { createAdminClient } from "@/lib/supabase/admin";
import { go, str } from "./util";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function subscribeNewsletter(f: FormData) {
  const email = str(f, "email").toLowerCase();
  if (!EMAIL.test(email)) go("/", "err", "Enter a valid email address.");
  await createAdminClient().from("newsletter_subscribers").upsert({ email });
  go("/", "msg", "You're subscribed.");
}

export async function sendContact(f: FormData) {
  const email = str(f, "email");
  if (!EMAIL.test(email) || !str(f, "message") || !str(f, "name")) go("/contact", "err", "Fill in your name, a valid email and a message.");
  await createAdminClient().from("contact_messages").insert({
    name: str(f, "name").slice(0, 120), email, subject: str(f, "subject").slice(0, 200), message: str(f, "message").slice(0, 5000),
  });
  go("/contact", "msg", "Message sent. We'll reply by email.");
}
