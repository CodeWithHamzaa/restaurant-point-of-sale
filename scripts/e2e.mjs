// Runs Playwright, on a virtual screen where Linux has none, because the desktop app needs a window.
import { spawnSync } from 'node:child_process'

const args = ['playwright', 'test', ...process.argv.slice(2)]
const headless = process.platform === 'linux' && !process.env.DISPLAY
const [command, rest] = headless ? ['xvfb-run', ['--auto-servernum', 'npx', ...args]] : ['npx', args]
const { status } = spawnSync(command, rest, { stdio: 'inherit', shell: process.platform === 'win32' })
process.exit(status ?? 1)
