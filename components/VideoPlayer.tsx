"use client";
import { useEffect, useRef, useState } from "react";

type Props = { lessonId?: string; previewCourse?: string; canTrack: boolean; completed: boolean; prevHref?: string; nextHref?: string; onlyPlayer?: boolean };

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src; s.onload = () => resolve(); s.onerror = () => reject(); document.head.appendChild(s);
  });
}

/**
 * Plays a signed embed. Play/pause, fullscreen and playback speed come from the host player (Bunny / Cloudflare).
 * This component adds resume, progress tracking, completion and lesson navigation on top, via each player's postMessage SDK.
 */
export default function VideoPlayer({ lessonId, previewCourse, canTrack, completed, prevHref, nextHref, onlyPlayer }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(completed);
  const [cert, setCert] = useState<string | null>(null);
  const meta = useRef<{ provider?: string; startAt: number }>({ startAt: 0 });
  const last = useRef(0);

  async function report(position: number, isDone: boolean) {
    if (!canTrack || !lessonId) return;
    const r = await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, position, completed: isDone }) });
    if (r.ok) { const j = await r.json(); if (j.certificate_code) setCert(j.certificate_code); }
  }
  async function complete(position = 0) { setDone(true); await report(position, true); }

  useEffect(() => {
    let off = false;
    const q = previewCourse ? `previewCourse=${previewCourse}` : `lessonId=${lessonId}`;
    fetch(`/api/video/token?${q}`, { cache: "no-store" }).then(async (r) => {
      const j = await r.json();
      if (off) return;
      if (!r.ok) return setError(j.error || "Video unavailable");
      meta.current = { provider: j.provider, startAt: j.startAt || 0 };
      setSrc(j.embedUrl);
    }).catch(() => setError("Could not load the video."));
    return () => { off = true; };
  }, [lessonId, previewCourse]);

  useEffect(() => {
    if (!src || !frame.current) return;
    let player: any, cancelled = false;
    const tick = (seconds: number, duration: number) => {
      if (!canTrack) return;
      if (seconds - last.current >= 10) { last.current = seconds; report(seconds, false); }
      if (!done && duration && seconds / duration >= 0.9) complete(seconds);
    };
    (async () => {
      try {
        if (meta.current.provider === "bunny") {
          await loadScript("https://assets.mediadelivery.net/playerjs/player-0.1.0.min.js");
          if (cancelled) return;
          player = new (window as any).playerjs.Player(frame.current);
          player.on("ready", () => { if (meta.current.startAt > 5) player.setCurrentTime(meta.current.startAt); });
          player.on("timeupdate", (d: any) => tick(d.seconds, d.duration));
          player.on("ended", () => complete());
        } else {
          await loadScript("https://embed.cloudflarestream.com/embed/sdk.latest.js");
          if (cancelled) return;
          player = (window as any).Stream(frame.current);
          player.addEventListener("loadedmetadata", () => { if (meta.current.startAt > 5) player.currentTime = meta.current.startAt; });
          player.addEventListener("timeupdate", () => tick(player.currentTime, player.duration));
          player.addEventListener("ended", () => complete());
        }
      } catch { /* progress tracking is best-effort; playback still works */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return (
    <div>
      <div className="player">
        {error ? <div style={{ color: "#fff", padding: 24 }}>{error}</div> : src ? <iframe ref={frame} src={src} title="Lesson video" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> : <div style={{ color: "#fff", padding: 24 }}>Loading video...</div>}
      </div>
      {!onlyPlayer && (
        <div className="row between" style={{ marginTop: 14 }}>
          <div className="row">
            {prevHref ? <a className="btn ghost sm" href={prevHref}>Previous lesson</a> : <span />}
            {nextHref && <a className="btn ghost sm" href={nextHref}>Next lesson</a>}
          </div>
          {canTrack && (done ? <span className="badge ok">Lesson completed</span> : <button className="btn sm" onClick={() => complete()}>Mark as complete</button>)}
        </div>
      )}
      {cert && <div className="notice ok" style={{ marginTop: 14 }}>You earned a certificate. <a href={`/certificate/${cert}`}>View certificate</a></div>}
    </div>
  );
}
