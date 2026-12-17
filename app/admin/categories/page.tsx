import { createClient } from "@/lib/supabase/server";
import { Notice, Table, StatusBadge } from "@/components/ui";
import { createCategory, toggleCategory } from "@/lib/actions/admin";
export default async function Categories({ searchParams }: { searchParams: any }) {
  const { data } = await createClient().from("categories").select("*").order("name");
  return (<><h1>Categories</h1><Notice sp={searchParams} />
    <form action={createCategory} className="inline-form panel"><div><label htmlFor="n">Name</label><input id="n" name="name" required /></div><div className="grow"><label htmlFor="d">Description</label><input id="d" name="description" /></div><button className="btn">Add category</button></form>
    <div className="mt"><Table head={["Name", "Slug", "Status", ""]}>
      {(data || []).map((c: any) => <tr key={c.id}><td>{c.name}</td><td>{c.slug}</td><td><StatusBadge s={c.is_active ? "active" : "suspended"} /></td>
        <td><form action={toggleCategory}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="on" value={c.is_active ? "0" : "1"} /><button className="btn ghost sm">{c.is_active ? "Hide" : "Show"}</button></form></td></tr>)}
    </Table></div></>);
}
