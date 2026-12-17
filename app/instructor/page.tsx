import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { Stat, Notice } from "@/components/ui";
import { ngn } from "@/lib/format";
export const metadata = { title: "Instructor dashboard" };
export default async function Overview({ searchParams }: { searchParams: any }) {
  const { profile } = await requireRole(["instructor", "admin"], "/instructor");
  const { data: s } = await createClient().rpc("fn_instructor_stats");
  return (<>
    <h1>Instructor dashboard</h1><Notice sp={searchParams} />
    {profile.role === "admin" && <p className="notice">You are signed in as an administrator. Courses you create here are TekSkool-owned (the platform keeps 100% of sales).</p>}
    <div className="stats">
      <Stat label="Total courses" value={s?.total_courses ?? 0} /><Stat label="Published courses" value={s?.published_courses ?? 0} />
      <Stat label="Pending approval" value={s?.pending_courses ?? 0} /><Stat label="Total students" value={s?.total_students ?? 0} />
      <Stat label="Total enrolments" value={s?.total_enrolments ?? 0} /><Stat label="Course sales" value={s?.total_sales ?? 0} />
      <Stat label="Gross earnings" value={ngn(s?.gross_earnings)} /><Stat label="Platform commission" value={ngn(s?.platform_commission)} />
      <Stat label="Net earnings" value={ngn(s?.net_earnings)} /><Stat label="Available balance" value={ngn(s?.available_balance)} />
      <Stat label="Pending withdrawals" value={ngn(s?.pending_withdrawals)} /><Stat label="Paid out" value={ngn(s?.paid_out)} />
    </div>
    <a className="btn" href="/instructor/courses/new">Create a course</a>
  </>);
}
