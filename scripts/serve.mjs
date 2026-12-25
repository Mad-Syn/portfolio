// Static server for dist/, in this process, so nothing keeps running after the audit.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".pdf": "application/pdf", ".woff2": "font/woff2", ".woff": "font/woff", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };
export const serve = (root = "dist", port = 0) => new Promise((ok) => {
  const base = resolve(root);
  const server = createServer((req, res) => {
    let file = join(base, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
    try { if (!file.startsWith(base)) throw 0; if (statSync(file).isDirectory()) file = join(file, "index.html"); const { size } = statSync(file); res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "content-length": size }); createReadStream(file).pipe(res); }
    catch { res.writeHead(404).end(); }
  }).listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); } }));
});
