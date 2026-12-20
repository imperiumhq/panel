import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    port: 5190,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': { target: process.env.IMPERIUM_API_URL ?? 'http://localhost:3080', changeOrigin: true, ws: true },
    },
  },
})
