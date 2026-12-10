import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `bun --bun vite build` writes dist/client (assets) and dist/server/server.js (SSR `fetch`).
// apps/server serves both on its own port (spike S1). In dev, /api goes to the API server.
export default defineConfig({
  plugins: [tailwindcss(), tanstackStart(), viteReact()],
  server: {
    proxy: { "/api": "http://127.0.0.1:3000" },
  },
});
