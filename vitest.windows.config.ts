import { defineConfig } from 'vitest/config'

/** Runs on GitHub's Windows machine, where windows.yml has made a printer queue named "Counter Test". */
export default defineConfig({ test: { include: ['tests/windows/**/*.test.ts'], testTimeout: 120_000, hookTimeout: 60_000 } })
