import { defineConfig } from 'vitest/config'

// Sales are filed by the laptop's own clock, so the tests run on the restaurant's clock.
process.env.TZ = 'Asia/Karachi'

export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'] } })
