import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Avatar, CourseCard } from "@/components/ui";
export default async function InstructorPage({ params }: { params: { id: string } }) {
  const sb = createClient();
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const { data: i } = await sb.from("course_instructors").select("*").eq("id", params.id).maybeSingle();
  if (!i) notFound();
  const { data: courses } = await sb.from("courses").select("*").eq("instructor_id", i.id).eq("status", "published").order("enrolment_count", { ascending: false });
  return (
    <div className="section"><div className="wrap">
      <div className="row" style={{ gap: 24, alignItems: "flex-start" }}>
        <Avatar name={i.full_name} url={i.avatar_url} lg />
        <div className="narrow"><h1>{i.full_name}</h1><p className="muted">{i.headline}</p><p style={{ whiteSpace: "pre-wrap" }}>{i.bio}</p>
          <div className="cats">{(i.expertise || []).map((e: string) => <span className="badge" key={e}>{e}</span>)}</div>
          {i.website && <p><a href={i.website} rel="noopener noreferrer nofollow" target="_blank">Website</a></p>}</div>
      </div>
      <h2 className="mt">Courses by {i.full_name}</h2>
      <div className="cards">{(courses || []).map((c: any) => <CourseCard key={c.id} c={c} instructor={i} />)}</div>
    </div></div>
  );
}
