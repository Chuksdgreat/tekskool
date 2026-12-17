import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const QUERIES: Record<string, { table: string; select: string; cols: string[] }> = {
  students: { table: "profiles", select: "full_name, email, created_at, is_suspended", cols: ["full_name", "email", "created_at", "is_suspended"] },
  orders: { table: "orders", select: "reference, amount, currency, provider, status, created_at, paid_at", cols: ["reference", "amount", "currency", "provider", "status", "created_at", "paid_at"] },
  commissions: { table: "commissions", select: "order_id, gross_amount, rate, platform_amount, instructor_amount, status, created_at", cols: ["order_id", "gross_amount", "rate", "platform_amount", "instructor_amount", "status", "created_at"] },
  withdrawals: { table: "withdrawals", select: "id, instructor_id, amount, status, payout_reference, created_at, processed_at", cols: ["id", "instructor_id", "amount", "status", "payout_reference", "created_at", "processed_at"] },
  earnings: { table: "instructor_earnings", select: "instructor_id, entry_type, amount, description, created_at", cols: ["instructor_id", "entry_type", "amount", "description", "created_at"] },
};

// Neutralise spreadsheet formula injection and quote properly.
const cell = (v: any) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: Request, { params }: { params: { kind: string } }) {
  const v = await getViewer();
  if (!v || v.profile.role !== "admin" || v.profile.is_suspended) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const kind = params.kind === "instructors" ? "students" : params.kind;
  const q = QUERIES[kind];
  if (!q) return NextResponse.json({ error: "Unknown export" }, { status: 404 });
  const role = new URL(req.url).searchParams.get("role");
  let query: any = createAdminClient().from(q.table).select(q.select).order("created_at", { ascending: false }).limit(10000);
  if (q.table === "profiles") query = query.eq("role", params.kind === "instructors" || role === "instructor" ? "instructor" : "student");
  const { data } = await query;
  const csv = [q.cols.join(","), ...(data || []).map((r: any) => q.cols.map((c) => cell(r[c])).join(","))].join("\n");
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tekskool-${params.kind}.csv"` } });
}
