import { createClient } from "@/lib/supabase/server";
export const metadata = { title: "Course categories" };
export default async function Categories() {
  const sb = createClient();
  const { data: cats } = await sb.from("categories").select("id, name, slug, description").eq("is_active", true).order("name");
  const { data: cs } = await sb.from("courses").select("category_id").eq("status", "published");
  const n = new Map<string, number>();
  (cs || []).forEach((c: any) => n.set(c.category_id, (n.get(c.category_id) || 0) + 1));
  return (
    <div className="section"><div className="wrap"><h1>Categories</h1>
      <div className="cards">{(cats || []).map((c: any) => (
        <a key={c.id} className="card" href={`/courses?category=${c.slug}`}><div className="body"><h3>{c.name}</h3>
          <span className="small muted">{c.description || ""}{n.get(c.id) || 0} published course{n.get(c.id) === 1 ? "" : "s"}</span></div></a>
      ))}</div></div></div>
  );
}
