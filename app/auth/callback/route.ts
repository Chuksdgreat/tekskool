import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/actions/util";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) await createClient().auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), url.origin));
}
