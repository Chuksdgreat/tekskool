import { requireUser } from "@/lib/auth";
import { Shell } from "@/components/ui";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireUser("/dashboard");
  return <Shell title="My learning" links={[["/dashboard", "My courses"], ["/dashboard/certificates", "Certificates"], ["/dashboard/purchases", "Purchase history"], ["/dashboard/settings", "Profile settings"], ["/courses", "Browse courses"]]}>{children}</Shell>;
}
