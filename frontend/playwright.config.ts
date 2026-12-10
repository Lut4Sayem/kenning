import { defineConfig, devices } from '@playwright/test'

// E2E runs against the full app (Spring on :8080 serves /app/) in headless Chromium.
// A local run needs the app up with COLLAB_SECRET=e2e-only-secret and built with VITE_COLLAB_URL=ws://localhost:1234;
// the collab service below is started for you (CI starts it in the workflow instead).
export default defineConfig({
  testDir: './e2e',
  grepInvert: process.env.PERF || process.env.SHOTS ? undefined : /@perf|@shots/, // run on purpose: npm run e2e:perf, npm run shots
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'line',
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8080', trace: 'retain-on-failure' },
  // the touch project runs only the touch specs; everything else runs once, with a mouse
  projects: [
    { name: 'chromium', testIgnore: /-touch\.spec/ },
    { name: 'touch', testMatch: /-touch\.spec/, use: { ...devices['Desktop Chrome'], hasTouch: true, viewport: { width: 1280, height: 800 } } },
  ],
  webServer: process.env.CI
    ? undefined
    : {
        command: 'npm run build && node dist/main.js',
        cwd: '../collab',
        url: 'http://localhost:1234/health',
        reuseExistingServer: true,
        env: { COLLAB_SECRET: 'e2e-only-secret', APP_ORIGIN: 'http://localhost:8080', COLLAB_MAX_STATE_BYTES: '60000' },
      },
})
