"use client";
import { useState } from "react";
import * as tus from "tus-js-client";

export default function VideoUploader({ lessonId }: { lessonId: string }) {
  const [pct, setPct] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(""); setPct(0);
    const r = await fetch("/api/instructor/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId }) });
    const cfg = await r.json();
    if (!r.ok) { setPct(null); return setMsg(cfg.error || "Could not start upload"); }
    const upload = new tus.Upload(file, {
      endpoint: "https://video.bunnycdn.com/tusupload",
      retryDelays: [0, 3000, 5000, 10000],
      headers: { AuthorizationSignature: cfg.signature, AuthorizationExpire: String(cfg.expire), VideoId: cfg.videoId, LibraryId: String(cfg.libraryId) },
      metadata: { filetype: file.type, title: file.name },
      onError: (err) => { setPct(null); setMsg("Upload failed: " + err.message); },
      onProgress: (a, b) => setPct(Math.round((a / b) * 100)),
      onSuccess: () => { setPct(100); setMsg("Uploaded. Bunny is processing the video; it can take a few minutes. Reload to see it attached."); },
    });
    upload.start();
  }
  return (
    <div className="field">
      <label>Upload video (Bunny Stream)</label>
      <input type="file" accept="video/*" onChange={onFile} />
      {pct !== null && <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${pct}%` }} /></div>}
      {msg && <div className="hint" role="status">{msg}</div>}
    </div>
  );
}
