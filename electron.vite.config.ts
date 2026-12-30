import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

/** The desktop app. The website is built by vite.config.ts from the same screens. */
export default defineConfig({
  main: { build: { outDir: 'out/main', rollupOptions: { input: { index: 'src/main/index.ts', printWorker: 'src/main/printer/worker.ts', backupWorker: 'src/main/backupWorker.ts' } } } },
  // A page in a sandbox can only load a preload script in the older module format.
  preload: { build: { outDir: 'out/preload', rollupOptions: { input: 'src/preload/index.ts', output: { format: 'cjs', entryFileNames: '[name].cjs' } } } },
  renderer: { root: 'src/desktop', base: './', plugins: [react(), tailwindcss()], build: { outDir: 'out/renderer', emptyOutDir: true, rollupOptions: { input: 'src/desktop/index.html' } } },
})
