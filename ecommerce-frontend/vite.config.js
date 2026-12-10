import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173
  },
  build: {
    // Modern browsers only: smaller, faster code
    target: "es2020",
    // No source maps in production (they would expose the source code)
    sourcemap: false,
    // Warn if any single chunk grows past ~400 KB
    chunkSizeWarningLimit: 400
  }
});
