// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// For GitHub Pages project sites set BASE_PATH="/<repo>/" and SITE_URL="https://<user>.github.io".
// On Vercel, VERCEL_PROJECT_PRODUCTION_URL supplies the canonical HTTPS origin automatically unless SITE_URL overrides it.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const site = process.env.SITE_URL || (vercelHost ? `https://${vercelHost.replace(/^https?:\/\//, "")}` : undefined);

export default defineConfig({
  site,
  base: process.env.BASE_PATH || "/",
  output: "static",
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()], build: { chunkSizeWarningLimit: 900 } },
});
