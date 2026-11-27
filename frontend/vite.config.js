import { defineConfig } from 'vite'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const backend = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '^/(shorten-link|analytics|unlock)(/|$)': backend,
      '^/[A-Za-z0-9_-]{1,64}/?(?:\\?.*)?$': backend,
    },
  },
})
