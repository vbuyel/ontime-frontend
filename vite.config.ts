import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // the landing is its own page; building it hashes its CSS/JS so browsers never keep a stale copy
  build: { rollupOptions: { input: ["index.html", "landing.html"] } },
  server: {
    proxy: {
      "/api": "http://localhost:8000",
      "/ws": { target: "ws://localhost:8000", ws: true },
    },
  },
});
