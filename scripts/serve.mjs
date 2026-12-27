// Static server for dist/, in this process, so nothing keeps running after the audit.
// Enforces dist/_headers (Cloudflare Pages format) minus upgrade-insecure-requests on local HTTP so CSP is audited live.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".pdf": "application/pdf", ".woff2": "font/woff2", ".woff": "font/woff", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };

function loadRules(base) {
  const path = join(base, "_headers");
  if (!existsSync(path)) return [];
  const rules = [];
  let cur = null;
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const pat = line.trim();
      cur = { re: new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"), headers: {} };
      rules.push(cur);
    } else if (cur) {
      const i = line.indexOf(":");
      if (i > 0) {
        const k = line.slice(0, i).trim().toLowerCase();
        // Local loopback runs plain HTTP, so strip only upgrade-insecure-requests while keeping every other CSP directive active.
        const v = line.slice(i + 1).trim().replace(/;\s*upgrade-insecure-requests\b/gi, "");
        cur.headers[k] = v;
      }
    }
  }
  return rules;
}

export const serve = (root = "dist", port = 0) => new Promise((ok) => {
  const base = resolve(root);
  const rules = loadRules(base);
  const headersFor = (pathname, extra) => {
    // Without a rule of its own a file is never kept by the browser: after a new build a reload has to show that build.
    const out = { "cache-control": "no-store" };
    for (const r of rules) if (r.re.test(pathname)) Object.assign(out, r.headers);
    return { ...out, ...extra };
  };
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, "http://x").pathname;
    let file = join(base, normalize(decodeURIComponent(pathname)));
    try {
      if (!file.startsWith(base)) throw 0;
      if (statSync(file).isDirectory()) file = join(file, "index.html");
      const { size } = statSync(file);
      res.writeHead(200, headersFor(pathname, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "content-length": size }));
      createReadStream(file).pipe(res);
    } catch {
      try {
        const page = readFileSync(join(base, "404.html"));
        res.writeHead(404, headersFor(pathname, { "content-type": TYPES[".html"] })).end(extname(file) ? undefined : page);
      } catch {
        res.writeHead(404).end();
      }
    }
  }).listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); } }));
});
