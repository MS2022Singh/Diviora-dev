// Offline tests for worker.js with an in-memory R2 bucket. Run: node test.mjs
import worker from "./worker.js";
import assert from "node:assert/strict";

const files = {
  "catalog.json": JSON.stringify({ version: 1, name: "T", items: [
    { id: "a", type: "audio", title: "Song", url: "media/bhajans/aarti song.mp3", artwork: "media/bhajans/artwork.jpg" },
    { id: "b", type: "audio", title: "Public", url: "https://example.org/x.mp3" } ] }),
  "media/bhajans/aarti song.mp3": new Uint8Array([...Array(1000).keys()].map((i) => i % 256)),
};
const MEDIA = {
  async get(key, opts = {}) {
    const d = files[key]; if (d === undefined) return null;
    const bytes = typeof d === "string" ? new TextEncoder().encode(d) : d;
    let s = 0, len = bytes.length;
    if (opts.range) { if (opts.range.suffix !== undefined) { s = bytes.length - opts.range.suffix; len = opts.range.suffix; }
      else { s = opts.range.offset; len = opts.range.length ?? bytes.length - s; } }
    const slice = bytes.slice(s, s + len);
    return { size: bytes.length, range: opts.range, httpMetadata: {}, body: slice, text: async () => new TextDecoder().decode(slice) };
  },
};
const env = { MEDIA, SIGNING_KEY: "x".repeat(40), APP_KEYS: "app-key-1, app-key-2" };
const call = (path, headers = {}) => worker.fetch(new Request("https://media.test" + path, { headers }), env);

let r = await call("/catalog.json");
assert.equal(r.status, 401, "catalog needs the app key");
r = await call("/catalog.json", { "X-Diviora-Key": "wrong" });
assert.equal(r.status, 401);
r = await call("/catalog.json", { "X-Diviora-Key": "app-key-2" });
assert.equal(r.status, 200);
const cat = await r.json();
const signed = cat.items[0].url;
assert.match(signed, /^https:\/\/media\.test\/m\/media\/bhajans\/aarti%20song\.mp3\?exp=\d+&sig=/);
assert.equal(cat.items[1].url, "https://example.org/x.mp3", "absolute URLs untouched");
assert.ok(cat.items[0].expiresAt > Date.now());
assert.match(cat.items[0].artwork, /\/m\/media\/bhajans\/artwork\.jpg\?exp=/);

const u = new URL(signed);
r = await call(u.pathname + u.search);
assert.equal(r.status, 200); assert.equal(r.headers.get("content-length"), "1000"); assert.equal(r.headers.get("content-type"), "audio/mpeg");
r = await call(u.pathname + u.search, { Range: "bytes=10-19" });
assert.equal(r.status, 206); assert.equal(r.headers.get("content-range"), "bytes 10-19/1000");
assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [10,11,12,13,14,15,16,17,18,19]);
r = await call(u.pathname + u.search, { Range: "bytes=990-" });
assert.equal(r.status, 206); assert.equal(r.headers.get("content-range"), "bytes 990-999/1000");

const tampered = u.pathname.replace("aarti", "other") + u.search;
assert.equal((await call(tampered)).status, 403, "signature bound to path");
const badSig = u.pathname + u.search.replace(/sig=.{4}/, "sig=AAAA");
assert.equal((await call(badSig)).status, 403, "bad signature rejected");
const expired = u.pathname + u.search.replace(/exp=\d+/, "exp=1000");
assert.equal((await call(expired)).status, 403, "expired link rejected");
assert.equal((await call("/m/catalog.json?exp=9999999999&sig=x")).status, 403, "catalog not reachable via /m/");
assert.equal((await call("/media/bhajans/aarti%20song.mp3")).status, 404, "no unsigned access");
assert.equal((await worker.fetch(new Request("https://media.test/catalog.json", { method: "POST" }), env)).status, 405);
console.log("worker tests: all passed");
