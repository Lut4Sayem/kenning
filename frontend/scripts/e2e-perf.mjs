// Runs only the @perf spec (the default run skips it); an env var set here works on every OS.
import { spawnSync } from 'node:child_process'

const r = spawnSync('npx', ['playwright', 'test', '--grep', '@perf'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PERF: '1' },
})
process.exit(r.status ?? 1)
