import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version as string

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  define: { __IMPERIUM_VERSION__: JSON.stringify(version) },
  server: {
    port: 5190,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': { target: process.env.IMPERIUM_API_URL ?? 'http://localhost:3080', changeOrigin: true, ws: true },
    },
  },
})
