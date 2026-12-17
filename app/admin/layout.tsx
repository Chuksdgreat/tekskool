import { requireRole } from "@/lib/auth";
import { Shell } from "@/components/ui";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireRole("admin", "/admin");
  return <Shell title="Administration" links={[
    ["/admin", "Overview"], ["/admin/applications", "Instructor applications"], ["/admin/approvals", "Course approvals"], ["/admin/courses", "Courses"],
    ["/admin/instructors", "Instructors"], ["/admin/students", "Students"], ["/admin/categories", "Categories"], ["/admin/orders", "Orders and transactions"],
    ["/admin/commissions", "Commission"], ["/admin/earnings", "Instructor earnings"], ["/admin/withdrawals", "Withdrawals"], ["/admin/reviews", "Reviews"],
    ["/admin/settings", "Platform settings"], ["/instructor/courses", "TekSkool's own courses"],
  ]}>{children}</Shell>;
}
