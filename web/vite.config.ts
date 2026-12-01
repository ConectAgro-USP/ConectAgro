import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    // Sem globals o Testing Library não limpa o DOM entre os testes
    globals: true,
    // sem isso o fetch falso de um teste continua valendo nos seguintes
    unstubGlobals: true,
    setupFiles: ["@testing-library/jest-dom/vitest", "./src/test/setup.ts"],
    // a máquina cheia atrasa a digitação e as esperas
    testTimeout: 15_000,
    coverage: {
      // O SonarCloud lê a cobertura do frontend no lcov.info
      reporter: ["text", "lcovonly"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
      thresholds: { lines: 75 },
    },
  },
});
