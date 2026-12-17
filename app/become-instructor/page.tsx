import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { applyInstructor } from "@/lib/actions/student";
import { Notice, StatusBadge } from "@/components/ui";
export const metadata = { title: "Become an instructor" };

export default async function BecomeInstructor({ searchParams }: { searchParams: any }) {
  const v = await getViewer();
  const { data: rate } = await createClient().from("platform_settings").select("value").eq("key", "default_commission_rate").single();
  const { data: apps } = v ? await createClient().from("instructor_applications").select("*").eq("user_id", v.user.id).order("created_at", { ascending: false }).limit(1) : { data: [] as any[] };
  const app = apps?.[0];
  return (
    <div className="section"><div className="wrap narrow stack">
      <h1>Teach on TekSkool</h1>
      <p>Record your course once and sell it to learners across Nigeria and beyond. You keep {100 - Number(rate?.value ?? 20)}% of each sale by default, and TekSkool keeps {Number(rate?.value ?? 20)}% to cover payments, hosting and the marketplace. Example: on a ₦20,000 sale, you earn ₦{(20000 * (100 - Number(rate?.value ?? 20)) / 100).toLocaleString()}.</p>
      <p className="small muted">Any qualified person can apply. We review each application, then review every course before it is published. You own your content, subject to the platform terms.</p>
      <Notice sp={searchParams} />
      {!v ? <div className="panel"><p>Create a free account first, then come back to apply.</p><a className="btn" href="/register?next=/become-instructor">Create account</a> <a className="btn ghost" href="/login?next=/become-instructor">Log in</a></div>
        : v.profile.role !== "student" ? <div className="notice">You already have {v.profile.role} access. <a href={v.profile.role === "admin" ? "/admin" : "/instructor"}>Open dashboard</a></div>
        : app?.status === "pending" ? <div className="notice">Your application is under review <StatusBadge s="pending" /></div>
        : <>
          {app?.status === "rejected" && <div className="notice err">Your previous application was not approved.{app.review_note && <> Note: {app.review_note}</>} You may apply again.</div>}
          <form action={applyInstructor} className="panel">
            <div className="field"><label htmlFor="headline">Professional headline</label><input id="headline" name="headline" placeholder="e.g. Data analyst and Power BI trainer" required /></div>
            <div className="field"><label htmlFor="expertise">Areas of expertise</label><input id="expertise" name="expertise" placeholder="Comma separated: Excel, SQL, Power BI" required /></div>
            <div className="field"><label htmlFor="bio">Professional biography</label><textarea id="bio" name="bio" minLength={50} required /></div>
            <div className="field"><label htmlFor="experience">Teaching or industry experience</label><textarea id="experience" name="experience" /></div>
            <div className="grid2"><div className="field"><label htmlFor="portfolio_url">Portfolio or LinkedIn URL</label><input id="portfolio_url" name="portfolio_url" type="url" /></div>
              <div className="field"><label htmlFor="course_idea">First course idea</label><input id="course_idea" name="course_idea" /></div></div>
            <button className="btn">Submit application</button>
          </form></>}
    </div></div>
  );
}
