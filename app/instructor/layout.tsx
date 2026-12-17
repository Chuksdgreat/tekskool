import { requireRole } from "@/lib/auth";
import { Shell } from "@/components/ui";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireRole(["instructor", "admin"], "/instructor");
  const links: [string, string][] = [["/instructor", "Overview"], ["/instructor/courses", "My courses"]];
  if (profile.role === "instructor") links.push(["/instructor/students", "Students"], ["/instructor/earnings", "Sales and earnings"], ["/instructor/withdrawals", "Withdrawals"], ["/instructor/coupons", "Coupons"], ["/instructor/settings", "Profile and payout"]);
  return <Shell title={profile.role === "admin" ? "TekSkool courses" : "Instructor"} links={links}>{children}</Shell>;
}
