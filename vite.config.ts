import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    // Allow ngrok tunnels (hostnames change per session)
    allowedHosts: ['.ngrok-free.dev', '.ngrok.io'],
    // Same-origin API through the Vite/ngrok host → local backend.
    // Avoids mixed content, CORS, and client-side localhost when opened via HTTPS tunnel.
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/stream': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        ws: true,
      },
      '/camera': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
