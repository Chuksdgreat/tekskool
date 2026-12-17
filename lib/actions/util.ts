import { redirect } from "next/navigation";
export const go = (path: string, kind: "msg" | "err", text: string): never => {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(text)}`);
};
export const safeNext = (n?: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const num = (f: FormData, k: string) => { const v = str(f, k); return v === "" ? null : Number(v); };
