// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// For GitHub Pages project sites set BASE_PATH="/<repo>/" and SITE_URL="https://<user>.github.io".
// Cloudflare Pages, Vercel and user sites work with the defaults.
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || "/",
  output: "static",
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()], build: { chunkSizeWarningLimit: 900 } },
});
