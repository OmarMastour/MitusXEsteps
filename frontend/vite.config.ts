import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
