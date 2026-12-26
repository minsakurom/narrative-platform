import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const devApiTarget = process.env.NARRATIVE_DEV_API_TARGET?.trim() || "http://127.0.0.1:3000";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/health": { target: devApiTarget, changeOrigin: true },
      "/api": { target: devApiTarget, changeOrigin: true },
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
  build: {
    outDir: "dist",
    sourcemap: true,
    target: "es2022",
  },
});
