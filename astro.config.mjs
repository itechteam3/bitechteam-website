// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// Static site. Deployed on Vercel (framework preset: Astro, output: dist/).
export default defineConfig({
  site: "https://www.bitechteam.org",
  output: "static",
  trailingSlash: "ignore",
  build: { format: "directory" },
  server: { port: 4321 },
  vite: {
    // Cast: @tailwindcss/vite is typed against a newer Vite than Astro 5 bundles.
    plugins: [/** @type {any} */ (tailwindcss())],
  },
});
