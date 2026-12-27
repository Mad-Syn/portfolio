// Chromium with a real GPU, plus dist/ on a local port. Shared by the audit, the benchmark and the picture scripts.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { serve } from "./serve.mjs";

export const GPU = ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=vulkan"];
/** CHROMIUM_PATH names a browser; otherwise a Chromium under ~/.hermes/tools, otherwise Playwright's own. */
function find() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const base = join(homedir(), ".hermes", "tools");
  if (!existsSync(base)) return undefined;
  return readdirSync(base).filter((d) => d.startsWith("chromium-")).sort().reverse().map((d) => join(base, d, "chrome-linux64", "chrome")).find(existsSync);
}
export async function open({ args = GPU, root = "dist" } = {}) {
  const server = await serve(root), browser = await chromium.launch({ executablePath: find(), args });
  return { browser, url: server.url, done: async () => { await browser.close(); server.close(); } };
}
