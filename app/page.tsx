import { createClient } from "@/lib/supabase/server";
import { CourseCard, Notice, withInstructors, Avatar } from "@/components/ui";
import { ngn } from "@/lib/format";

export default async function Home({ searchParams }: { searchParams: any }) {
  const sb = createClient();
  const [{ data: feat }, { data: trend }, { data: cats }, { data: rate }] = await Promise.all([
    sb.from("courses").select("*").eq("status", "published").eq("is_featured", true).limit(8),
    sb.from("courses").select("*").eq("status", "published").order("enrolment_count", { ascending: false }).limit(4),
    sb.from("categories").select("name, slug").eq("is_active", true).order("name"),
    sb.from("platform_settings").select("value").eq("key", "default_commission_rate").single(),
  ]);
  const featured = await withInstructors(sb, feat || []);
  const trending = (await withInstructors(sb, trend || [])).filter((c) => c.enrolment_count > 0);
  const instrIds = [...new Set((await sb.from("courses").select("instructor_id, enrolment_count").eq("status", "published").order("enrolment_count", { ascending: false }).limit(30)).data?.map((c: any) => c.instructor_id) || [])].slice(0, 4);
  const { data: top } = instrIds.length ? await sb.from("course_instructors").select("*").in("id", instrIds) : { data: [] as any[] };
  const share = 100 - Number(rate?.value ?? 20);

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>Practical skills, taught by people who use them.</h1>
            <p>Pre-recorded courses in data analytics, AI and more, from instructors you can learn from at your own pace.</p>
            <form className="searchbar" action="/courses" role="search">
              <input name="q" placeholder="Search Excel, Power BI, SQL, AI..." aria-label="Search courses" />
              <button className="btn">Search</button>
            </form>
          </div>
          <div className="paths">
            <a className="path" href="/courses"><strong>Learn.</strong><span>Buy a course once and watch it whenever you like.</span><em>Browse courses</em></a>
            <a className="path" href="/become-instructor"><strong>Teach.</strong><span>Apply, publish your recorded course, reach students.</span><em>Become an instructor</em></a>
            <a className="path" href="/become-instructor"><strong>Earn.</strong><span>Instructors keep {share}% of each sale by default.</span><em>See how earning works</em></a>
          </div>
        </div>
      </section>

      <div className="wrap" style={{ paddingTop: 24 }}><Notice sp={searchParams} /></div>

      {featured.length > 0 && (
        <section className="section"><div className="wrap">
          <h2>Featured courses</h2>
          <div className="cards">{featured.map((c) => <CourseCard key={c.id} c={c} instructor={c.instructor} />)}</div>
        </div></section>
      )}

      <section className="section tint"><div className="wrap">
        <h2>Popular categories</h2>
        <div className="cats">{(cats || []).map((c: any) => <a key={c.slug} className="chip" href={`/courses?category=${c.slug}`}>{c.name}</a>)}</div>
      </div></section>

      {trending.length > 0 && (
        <section className="section"><div className="wrap">
          <h2>Trending courses</h2>
          <div className="cards">{trending.map((c) => <CourseCard key={c.id} c={c} instructor={c.instructor} />)}</div>
        </div></section>
      )}

      {(top || []).length > 0 && (
        <section className="section tint"><div className="wrap">
          <h2>Top instructors</h2>
          <div className="cards">{top!.map((i: any) => (
            <a key={i.id} href={`/instructors/${i.id}`} className="card"><div className="body" style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
              <Avatar name={i.full_name} url={i.avatar_url} /><div><h3 style={{ margin: 0 }}>{i.full_name}</h3><span className="small muted">{i.headline}</span></div></div></a>
          ))}</div>
        </div></section>
      )}

      <section className="section"><div className="wrap">
        <h2>Why learn with TekSkool</h2>
        <ul className="checks">
          <li>Courses are reviewed by our team before they go live.</li>
          <li>Videos are streamed securely. Only enrolled students can watch.</li>
          <li>Your progress is saved, so you resume exactly where you stopped.</li>
          <li>Earn a verifiable certificate when you complete a course.</li>
          <li>Pay in naira with Paystack or Flutterwave.</li>
          <li>Instructors own their content and are paid for every sale.</li>
        </ul>
      </div></section>

      <section className="section" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="cta-band">
          <div><h2>Know something worth teaching?</h2><p>Apply to become an instructor and publish your first course.</p></div>
          <a className="btn light" href="/become-instructor">Apply to teach</a>
        </div>
      </div></section>
    </>
  );
}
