import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Redirects to a 60-second signed URL once the caller is confirmed enrolled / owner / admin. RLS does the check. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user || !id) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { data: r } = await sb.from("lesson_resources").select("file_path, title").eq("id", id).maybeSingle();  // RLS-filtered
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data } = await createAdminClient().storage.from("resources").createSignedUrl(r.file_path, 60, { download: true });
  if (!data) return NextResponse.json({ error: "File unavailable" }, { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
