import { ngn, duration, effectivePrice } from "@/lib/format";

export const initials = (n?: string | null) => (n || "?").split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();

export function Notice({ sp }: { sp?: { msg?: string; err?: string } }) {
  if (!sp) return null;
  if (sp.err) return <div className="notice err" role="alert">{sp.err}</div>;
  if (sp.msg) return <div className="notice ok" role="status">{sp.msg}</div>;
  return null;
}

export function Stars({ value, count }: { value: number; count?: number }) {
  const v = Math.round(Number(value) || 0);
  return <span className="small"><span className="stars" aria-label={`${value} out of 5`}>{"★".repeat(v)}{"☆".repeat(5 - v)}</span>{count != null && <span className="muted"> {Number(value).toFixed(1)} ({count})</span>}</span>;
}

export function Avatar({ name, url, lg }: { name?: string | null; url?: string | null; lg?: boolean }) {
  return url ? <img className={`avatar ${lg ? "lg" : ""}`} src={url} alt="" /> : <span className={`avatar ${lg ? "lg" : ""}`}>{initials(name)}</span>;
}

export function StatusBadge({ s }: { s: string }) {
  const cls = ["published", "paid", "approved", "success", "active"].includes(s) ? "ok" : ["pending", "pending_review", "draft"].includes(s) ? "warn" : ["rejected", "suspended", "failed", "refunded", "reversed"].includes(s) ? "bad" : "";
  return <span className={`badge ${cls}`}>{s.replace("_", " ")}</span>;
}

export function Price({ c }: { c: any }) {
  const p = effectivePrice(c);
  if (p === 0) return <span className="price">Free</span>;
  return <span className="price">{ngn(p)}{p < Number(c.price_ngn) && <s>{ngn(c.price_ngn)}</s>}</span>;
}

export function CourseCard({ c, instructor, category }: { c: any; instructor?: any; category?: string }) {
  return (
    <a className="card" href={`/courses/${c.slug}`}>
      <div className="thumb">{c.thumbnail_url ? <img src={c.thumbnail_url} alt="" /> : c.title}</div>
      <div className="body">
        {category && <span className="small muted">{category}</span>}
        <h3 style={{ margin: 0 }}>{c.title}</h3>
        {instructor && <span className="small muted">{instructor.full_name}</span>}
        <Stars value={c.rating_avg} count={c.rating_count} />
        <span className="small muted">{c.lesson_count} lessons{c.duration_seconds ? `, ${duration(c.duration_seconds)}` : ""}</span>
        <div style={{ marginTop: "auto", paddingTop: 8 }}><Price c={c} /></div>
      </div>
    </a>
  );
}

export function Pager({ page, total, size, params, base }: { page: number; total: number; size: number; params: Record<string, any>; base: string }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  const href = (p: number) => `${base}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(p) })}`;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => Math.abs(p - page) <= 2 || p === 1 || p === pages);
  return <nav className="pager" aria-label="Pagination">{nums.map((p) => (p === page ? <span key={p} aria-current="page">{p}</span> : <a key={p} href={href(p)}>{p}</a>))}</nav>;
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: string }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="tablewrap"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{has ? children : <tr><td colSpan={head.length} className="muted">{empty || "Nothing here yet."}</td></tr>}</tbody></table></div>
  );
}

export function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="stat"><span>{label}</span><b>{value}</b></div>;
}

export function Shell({ title, links, children }: { title: string; links: [string, string][]; children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside className="side" aria-label={title}><h4>{title}</h4>{links.map(([h, l]) => <a key={h} href={h}>{l}</a>)}</aside>
      <div className="main">{children}</div>
    </div>
  );
}

export const pageParams = (sp: any, size = 20) => {
  const page = Math.max(1, Number(sp?.page) || 1);
  return { page, size, from: (page - 1) * size, to: page * size - 1 };
};

/** Attach public instructor info to a list of courses without exposing private profile data. */
export async function withInstructors(supabase: any, courses: any[]) {
  const ids = [...new Set(courses.map((c) => c.instructor_id))];
  if (!ids.length) return courses;
  const { data } = await supabase.from("course_instructors").select("*").in("id", ids);
  const map = new Map((data || []).map((i: any) => [i.id, i]));
  return courses.map((c) => ({ ...c, instructor: map.get(c.instructor_id) }));
}
