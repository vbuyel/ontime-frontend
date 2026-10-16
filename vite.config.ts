import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// VITE_BASE=/repo-name/ for GitHub project Pages; leave unset (defaults to /) for local/custom domain.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    // Allow ngrok / Cloudflare quick tunnels (hostnames change per session)
    allowedHosts: ['.ngrok-free.dev', '.ngrok.io', '.trycloudflare.com'],
    // Same-origin API through the Vite/ngrok host → local backend.
    // Avoids mixed content, CORS, and client-side localhost when opened via HTTPS tunnel.
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      // Presigned photo uploads: the S3 endpoint is localhost:9000 on the dev machine, which a
      // phone cannot reach. upload.ts rewrites local storage URLs to this same-origin path.
      '/storage': {
        target: 'http://localhost:9000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/storage/, ''),
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
