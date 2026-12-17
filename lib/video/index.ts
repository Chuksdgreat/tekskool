import "server-only";
import crypto from "crypto";

export type VideoProvider = "bunny" | "cloudflare";
const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/** Short-lived signed embed URL. The raw video id/URL is never sent to the browser without a token. */
export function signedEmbedUrl(provider: VideoProvider, videoId: string, ttlSeconds = 3 * 3600): string {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  if (provider === "bunny") {
    const lib = process.env.BUNNY_LIBRARY_ID!;
    const token = crypto.createHash("sha256").update(process.env.BUNNY_EMBED_TOKEN_KEY! + videoId + expires).digest("hex");
    return `https://iframe.mediadelivery.net/embed/${lib}/${videoId}?token=${token}&expires=${expires}&autoplay=false&preload=true&responsive=true`;
  }
  const kid = process.env.CF_STREAM_SIGNING_KEY_ID!;
  const pem = Buffer.from(process.env.CF_STREAM_SIGNING_PEM_BASE64!, "base64").toString("utf8");
  const head = b64u(JSON.stringify({ alg: "RS256", kid }));
  const body = b64u(JSON.stringify({ sub: videoId, kid, exp: expires, nbf: Math.floor(Date.now() / 1000) - 60 }));
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${body}`).sign(pem).toString("base64url");
  return `https://customer-${process.env.CF_STREAM_CUSTOMER_CODE}.cloudflarestream.com/${head}.${body}.${sig}/iframe`;
}

export const bunnyConfigured = () => !!(process.env.BUNNY_LIBRARY_ID && process.env.BUNNY_STREAM_API_KEY);

/** Creates an empty Bunny video and returns signed TUS upload credentials for direct browser upload. */
export async function createBunnyUpload(title: string) {
  const lib = process.env.BUNNY_LIBRARY_ID!, key = process.env.BUNNY_STREAM_API_KEY!;
  const r = await fetch(`https://video.bunnycdn.com/library/${lib}/videos`, {
    method: "POST", headers: { AccessKey: key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify({ title }),
  });
  if (!r.ok) throw new Error("Could not create video on Bunny Stream");
  const { guid } = await r.json();
  const expire = Math.floor(Date.now() / 1000) + 6 * 3600;
  const signature = crypto.createHash("sha256").update(lib + key + expire + guid).digest("hex");
  return { videoId: guid as string, libraryId: lib, expire, signature };
}

export async function bunnyVideoLength(videoId: string): Promise<number> {
  const r = await fetch(`https://video.bunnycdn.com/library/${process.env.BUNNY_LIBRARY_ID}/videos/${videoId}`, {
    headers: { AccessKey: process.env.BUNNY_STREAM_API_KEY!, accept: "application/json" }, cache: "no-store",
  });
  if (!r.ok) return 0;
  return Math.round((await r.json()).length || 0);
}
