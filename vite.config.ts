/// <reference types="vitest/config" />
import { defineConfig } from "vite";

export default defineConfig({
  // Phase 1 prototype: zero-friction. No auth, no backend.
  root: ".",
  server: {
    host: true, // expose on LAN so a phone can hit the dev server (mobile-first testing)
    port: 5188,
    strictPort: true, // fail loudly instead of silently hopping to another port
  },
  build: {
    target: "es2020",
    outDir: "dist",
  },
  test: {
    globals: true,
    environment: "node", // core is pure — no DOM needed for the math suite
    include: ["tests/**/*.test.ts"],
  },
});
