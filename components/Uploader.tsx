"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Uploads straight from the browser to Supabase Storage (own folder only, enforced by storage RLS), then fills a hidden form field. */
export default function Uploader({ bucket, name, accept, label }: { bucket: "thumbnails" | "avatars" | "resources"; name: string; accept?: string; label: string }) {
  const [value, setValue] = useState("");
  const [state, setState] = useState("");
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) return setState("File is larger than 50 MB.");
    setState("Uploading...");
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return setState("Please log in again.");
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${user.id}/${Date.now()}-${safe}`;
    const { error } = await sb.storage.from(bucket).upload(path, file, { contentType: file.type });
    if (error) return setState(error.message);
    setValue(bucket === "resources" ? path : sb.storage.from(bucket).getPublicUrl(path).data.publicUrl);
    setState(`Uploaded: ${file.name}`);
  }
  return (
    <div className="field">
      <label>{label}</label>
      <input type="file" accept={accept} onChange={onFile} />
      <input type="hidden" name={name} value={value} />
      {state && <div className="hint" role="status">{state}</div>}
    </div>
  );
}
