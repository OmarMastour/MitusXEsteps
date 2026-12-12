import { defineConfig, type Plugin } from "vite";
import fs from "node:fs";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

/** Lists the portraits dropped into public/personas/ (AI-generated, see docs/persona_image_prompts.md).
 *  Missing portraits fall back to a locally drawn avatar, so no request ever 404s. */
function personaPortraits(): Plugin {
  const id = "virtual:persona-portraits";
  const dir = path.resolve(__dirname, "public/personas");
  return {
    name: "persona-portraits",
    resolveId: (i) => (i === id ? "\0" + id : undefined),
    load(i) {
      if (i !== "\0" + id) return;
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".webp")) : [];
      return `export default ${JSON.stringify(files)};`;
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), personaPortraits()],
  // The clinician chunk is ~506 kB, almost all Recharts (140 kB gzipped); lazy-loaded per route.
  build: { chunkSizeWarningLimit: 600 },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  server: {
    port: 5173,
    // The front end calls /api/*; Vite forwards it to FastAPI on :8000.
    // API_PROXY_TARGET lets scripts/screenshots.py point a second dev server at a throwaway API.
    proxy: {
      "/api": {
        target: process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000",
        rewrite: (p) => p.replace(/^\/api/, ""),
      },
    },
  },
});
