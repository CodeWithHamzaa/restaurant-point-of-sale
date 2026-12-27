import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  cacheDir: '../../../node_modules/.vite-harness',
  plugins: [react(), tailwindcss()],
  server: { port: 4174, strictPort: true, fs: { allow: ['../../..'] } },
})
