import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const { lessonId, position, completed } = await req.json();
  const { data, error } = await createClient().rpc("fn_update_progress", {
    p_lesson: lessonId, p_position: Math.floor(Number(position) || 0), p_completed: !!completed,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json(data);
}
