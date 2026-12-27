import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** The website. The desktop app is built by electron.vite.config.ts from the same screens. */
export default defineConfig({
  root: 'src/web',
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../../dist-web', emptyOutDir: true },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
})
