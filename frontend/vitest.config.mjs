import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// Configuración de vitest para el proyecto Next.js (independiente de next.config):
// jsdom + alias @ + setup de testing-library. Los tests montan las páginas con
// los providers del layout y un backend fake sobre fetch mockeado.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: false,
    setupFiles: ["./src/test/setup.jsx"],
    css: false,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
});
