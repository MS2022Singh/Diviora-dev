// Runs worker.js locally against a folder (instead of R2), for testing with the app or curl.
// Usage: node local-dev.mjs <folder> [port]   (env SIGNING_KEY, APP_KEYS)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import worker from "./worker.js";

const root = path.resolve(process.argv[2] || ".");
const port = parseInt(process.argv[3] || "8787", 10);
const MEDIA = {
  async get(key, opts = {}) {
    const p = path.join(root, key);
    if (!p.startsWith(root) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return null;
    const size = fs.statSync(p).size;
    let s = 0, len = size;
    if (opts.range) { if (opts.range.suffix !== undefined) { s = size - opts.range.suffix; len = opts.range.suffix; }
      else { s = opts.range.offset; len = opts.range.length ?? size - s; } }
    const buf = Buffer.alloc(Math.max(0, len)); const fd = fs.openSync(p, "r"); fs.readSync(fd, buf, 0, len, s); fs.closeSync(fd);
    return { size, range: opts.range, httpMetadata: {}, body: buf, text: async () => buf.toString("utf8") };
  },
};
const env = { MEDIA, SIGNING_KEY: process.env.SIGNING_KEY || "local-dev-signing-key-change-me-0123456789", APP_KEYS: process.env.APP_KEYS || "dev-key" };
http.createServer(async (req, res) => {
  const r = await worker.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
  console.log(req.method, req.url.split("?")[0], r.status, req.headers["x-diviora-key"] ? "(with app key)" : "", req.headers.range || "");
}).listen(port, () => console.log(`DIVIORA secure server (local) on :${port}, serving ${root}`));
