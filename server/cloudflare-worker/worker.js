/**
 * DIVIORA secure content server (Cloudflare Worker + PRIVATE R2 bucket).
 *
 *  GET /catalog.json   → requires header X-Diviora-Key ∈ APP_KEYS. Returns the catalog with every media URL
 *                        replaced by a signed link that expires after LINK_TTL_SECONDS (default 6 h).
 *  GET /m/<path>?exp&sig → streams that object from R2 only if the HMAC signature is valid and not expired.
 *                        Supports HTTP Range (seeking). Anything else → 404.
 *
 * Bindings (Cloudflare dashboard → Worker → Settings):
 *   MEDIA        R2 bucket binding (the bucket stays private: no public r2.dev URL)
 *   SIGNING_KEY  secret: long random string used to sign links
 *   APP_KEYS     secret: comma-separated content keys the app may send (same value as GitHub secret DIVIORA_CONTENT_KEY)
 *   LINK_TTL_SECONDS (optional variable)
 *
 * The bucket must contain catalog.json whose item "url" values are RELATIVE paths such as "media/bhajans/aarti.mp3"
 * (publish_content.py --relative-urls writes exactly that).
 */
const enc = new TextEncoder();

async function hmac(key, message) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function json(body, status = 200, extra = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", ...extra },
  });
}

const MIME = {
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/ogg", flac: "audio/flac",
  wav: "audio/wav", mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mkv: "video/x-matroska",
  m3u8: "application/vnd.apple.mpegurl", mpd: "application/dash+xml", ts: "video/mp2t", m4s: "video/iso.segment",
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
};

function appKeyOk(request, env) {
  const sent = request.headers.get("x-diviora-key") || "";
  const keys = (env.APP_KEYS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return keys.some((k) => safeEqual(k, sent));
}

async function signedUrl(origin, path, env, exp) {
  const sig = await hmac(env.SIGNING_KEY, `${path}\n${exp}`);
  return `${origin}/m/${path.split("/").map(encodeURIComponent).join("/")}?exp=${exp}&sig=${sig}`;
}

async function serveCatalog(request, env, url) {
  if (!appKeyOk(request, env)) return json({ error: "unauthorized" }, 401);
  const obj = await env.MEDIA.get("catalog.json");
  if (!obj) return json({ error: "catalog.json missing in bucket" }, 500);
  const catalog = JSON.parse(await obj.text());
  const ttl = Math.max(300, parseInt(env.LINK_TTL_SECONDS || "21600", 10));
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const sign = async (u) => (u && !/^https?:\/\//i.test(u) ? signedUrl(url.origin, u.replace(/^\/+/, ""), env, exp) : u);
  for (const item of catalog.items || []) {
    item.url = await sign(item.url);
    if (item.artwork) item.artwork = await sign(item.artwork);
    item.expiresAt = exp * 1000;
  }
  return json(catalog);
}

async function serveMedia(request, env, url) {
  const path = decodeURIComponent(url.pathname.slice(3));
  const exp = parseInt(url.searchParams.get("exp") || "0", 10);
  const sig = url.searchParams.get("sig") || "";
  const now = Math.floor(Date.now() / 1000);
  if (!path || path.includes("..") || path === "catalog.json" || !exp || exp < now) return new Response("Link expired or invalid", { status: 403 });
  if (!safeEqual(sig, await hmac(env.SIGNING_KEY, `${path}\n${exp}`))) return new Response("Bad signature", { status: 403 });

  const range = request.headers.get("range");
  const opts = {};
  let start, end;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m) {
      if (m[1] === "" && m[2] !== "") opts.range = { suffix: parseInt(m[2], 10) };
      else { start = parseInt(m[1], 10); end = m[2] ? parseInt(m[2], 10) : undefined; opts.range = end !== undefined ? { offset: start, length: end - start + 1 } : { offset: start }; }
    }
  }
  const obj = await env.MEDIA.get(path, opts);
  if (!obj) return new Response("Not found", { status: 404 });
  const ext = path.split(".").pop().toLowerCase();
  const headers = new Headers({
    "content-type": obj.httpMetadata?.contentType || MIME[ext] || "application/octet-stream",
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=3600",
    "x-content-type-options": "nosniff",
  });
  if (opts.range && obj.range) {
    const s = obj.range.offset ?? (obj.size - obj.range.suffix);
    const len = obj.range.length ?? (obj.size - s);
    headers.set("content-range", `bytes ${s}-${s + len - 1}/${obj.size}`);
    headers.set("content-length", String(len));
    return new Response(request.method === "HEAD" ? null : obj.body, { status: 206, headers });
  }
  headers.set("content-length", String(obj.size));
  return new Response(request.method === "HEAD" ? null : obj.body, { status: 200, headers });
}

export default {
  async fetch(request, env) {
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405 });
    if (!env.SIGNING_KEY || env.SIGNING_KEY.length < 32) return json({ error: "server not configured (SIGNING_KEY)" }, 500);
    const url = new URL(request.url);
    if (url.pathname === "/catalog.json") return serveCatalog(request, env, url);
    if (url.pathname.startsWith("/m/")) return serveMedia(request, env, url);
    return new Response("Not found", { status: 404 });
  },
};
