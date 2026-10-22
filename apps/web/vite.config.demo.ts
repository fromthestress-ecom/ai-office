import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Bản demo một file HTML (chạy không cần server): `pnpm build:demo`
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: { outDir: "dist-demo", chunkSizeWarningLimit: 4000 },
});
