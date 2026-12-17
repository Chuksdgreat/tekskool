import { createClient } from "@/lib/supabase/server";
import { CourseCard, Pager, withInstructors } from "@/components/ui";

export const metadata = { title: "Browse courses" };
const SIZE = 12;

export default async function Courses({ searchParams: sp }: { searchParams: any }) {
  const sb = createClient();
  const page = Math.max(1, Number(sp.page) || 1);
  const { data: cats } = await sb.from("categories").select("id, name, slug").eq("is_active", true).order("name");
  const cat = (cats || []).find((c: any) => c.slug === sp.category);

  let q = sb.from("courses").select("*", { count: "exact" }).eq("status", "published");
  if (sp.q) { const t = String(sp.q).replace(/[%,()]/g, " ").trim(); q = q.or(`title.ilike.%${t}%,short_description.ilike.%${t}%`); }
  if (cat) q = q.eq("category_id", cat.id);
  if (sp.level) q = q.eq("level", sp.level);
  if (sp.price === "free") q = q.eq("price_ngn", 0);
  if (sp.price === "paid") q = q.gt("price_ngn", 0);
  const sort = sp.sort || "popular";
  q = sort === "newest" ? q.order("published_at", { ascending: false })
    : sort === "rating" ? q.order("rating_avg", { ascending: false })
    : sort === "price_asc" ? q.order("price_ngn", { ascending: true })
    : sort === "price_desc" ? q.order("price_ngn", { ascending: false })
    : q.order("enrolment_count", { ascending: false });
  const { data, count } = await q.range((page - 1) * SIZE, page * SIZE - 1);
  const courses = await withInstructors(sb, data || []);
  const catName = new Map((cats || []).map((c: any) => [c.id, c.name]));

  return (
    <div className="section"><div className="wrap">
      <h1>{cat ? cat.name : "Browse courses"}</h1>
      <form className="filters" role="search">
        <input name="q" defaultValue={sp.q} placeholder="Search courses" aria-label="Search" />
        <select name="category" defaultValue={sp.category || ""} aria-label="Category"><option value="">All categories</option>{(cats || []).map((c: any) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select>
        <select name="level" defaultValue={sp.level || ""} aria-label="Level"><option value="">Any level</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>
        <select name="sort" defaultValue={sort} aria-label="Sort"><option value="popular">Most popular</option><option value="newest">Newest</option><option value="rating">Top rated</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select>
        <button className="btn">Filter</button>
      </form>
      {courses.length === 0 ? <p className="muted">No courses match yet. Try a different search, or check back soon.</p> :
        <div className="cards">{courses.map((c) => <CourseCard key={c.id} c={c} instructor={c.instructor} category={catName.get(c.category_id) as string} />)}</div>}
      <Pager page={page} total={count || 0} size={SIZE} base="/courses" params={{ q: sp.q, category: sp.category, level: sp.level, sort: sp.sort }} />
    </div></div>
  );
}
