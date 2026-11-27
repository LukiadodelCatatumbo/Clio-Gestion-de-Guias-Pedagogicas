import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// El backend Go corre en :8080; en desarrollo Vite hace proxy de /api.
// El build de producción se escribe en backend/web/dist para que `go build`
// lo incruste con go:embed y sirva todo desde un solo binario (ver README).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: '../backend/web/dist',
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
  },
})
