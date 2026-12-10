// Takes the README screenshots (e2e/readme-shots.spec.ts) into Docs/screenshots/, against the local app + collab service.
import { spawnSync } from 'node:child_process'

const r = spawnSync('npx', ['playwright', 'test', '--grep', '@shots', '--project', 'chromium', '--trace', 'off'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, SHOTS: '1' },
})
process.exit(r.status ?? 1)
