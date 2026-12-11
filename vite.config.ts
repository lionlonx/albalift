import { defineConfig } from "vite";
import { resolve } from "node:path";
export default defineConfig({
  root: resolve(__dirname, "preview"),
  publicDir: resolve(__dirname, "public"),
  base: "./",
  build: { outDir: resolve(__dirname, "demo-para-subir"), emptyOutDir: true },
  resolve: { alias: { "@": __dirname } },
  server: { port: 5173 },
  preview: { port: 4173 },
});
