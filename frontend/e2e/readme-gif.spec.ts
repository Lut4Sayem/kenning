import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { board, post } from './boards'
import { editable, write } from './writing'

// The README's GIF, not a test: run on purpose with `SHOTS=1 npx playwright test readme-gif` (skipped by the default run,
// grepInvert @shots). Needs the local app + collaboration service, and ffmpeg. Writes Docs/screenshots/live.gif.
test.setTimeout(120_000)

const OUT = '../Docs/screenshots/live.gif'
const SIZE = { width: 1120, height: 700 }

async function person(browser: Browser, name: string) {
  const context = await browser.newContext({ viewport: SIZE, colorScheme: 'light' })
  const page = await context.newPage()
  const email = `gif-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
  expect((await page.request.post('/api/auth/register', { data: { fullName: name, email, password: 'password123' } })).ok()).toBeTruthy()
  expect((await page.request.post('/api/auth/login', { data: { email, password: 'password123' } })).ok()).toBeTruthy()
  await page.goto('/app') // sets the CSRF cookie
  return { page, call: (url: string, data?: unknown) => post(page.request, context, url, data) }
}

/** Keeps every frame the browser paints with its time, then lets ffmpeg make one GIF with its own palette. */
async function record(page: Page, scene: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page)
  const frames: { data: string; at: number }[] = []
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ data: f.data, at: f.metadata.timestamp! })
    void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId })
  })
  await cdp.send('Page.startScreencast', { format: 'png', maxWidth: SIZE.width, maxHeight: SIZE.height })
  await scene()
  const end = Date.now() / 1000
  await cdp.send('Page.stopScreencast')
  const dir = mkdtempSync(join(tmpdir(), 'kenning-gif-'))
  const list = frames.map((f, i) => {
    writeFileSync(join(dir, `${i}.png`), f.data, 'base64')
    return `file '${i}.png'\nduration ${Math.max(0.01, (frames[i + 1]?.at ?? end) - f.at).toFixed(3)}`
  })
  writeFileSync(join(dir, 'list.txt'), list.join('\n') + `\nfile '${frames.length - 1}.png'\n`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-i', join(dir, 'list.txt'), '-vf',
    'fps=12,scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', OUT])
  rmSync(dir, { recursive: true })
}

test('README GIF @shots', async ({ browser }) => {
  const ayesha = await person(browser, 'Ayesha Rahman')
  const rafi = await person(browser, 'Rafi Hasan')
  const team = await ayesha.call('/api/teams', { teamName: 'Thesis group', teamDescription: '' })
  const space = await ayesha.call(`/api/teams/${team.id}/spaces`, { name: 'Bus tracker', description: '' })
  const invite = await ayesha.call(`/api/teams/${team.id}/invite`)
  const request = await rafi.call(`/api/team-invites/${invite.inviteCode}/join`)
  await ayesha.call(`/api/teams/${team.id}/join-requests/${request.id}/accept`, { role: 'EDITOR' })
  const node = (title: string, type?: 'BOARD') => ayesha.call(`/api/spaces/${space.id}/nodes`, { title, type })
  const notes = await node('Weekly sync')
  const sketch = await node('System architecture', 'BOARD')
  await node('API design notes')
  await node('সাক্ষাৎকারের সারাংশ')

  const a = ayesha.page, r = rafi.page
  await a.goto(`/app/b/${sketch.id}`)
  await expect(board(a)).toHaveAttribute('data-ready', 'true')
  await a.getByRole('button', { name: 'Mermaid', exact: true }).click()
  await a.getByRole('textbox').fill(['flowchart LR', '  Bus[Bus app] -->|GPS| API[API]', '  Student[Student app] -->|ETA| API', '  API --> DB[Database]', '  API --> Map[Live map]'].join('\n'))
  await a.getByRole('button', { name: 'Insert' }).click()
  await expect(board(a)).toHaveAttribute('data-live', /rectangle/)
  await a.waitForTimeout(2500)
  await a.goto(`/app/p/${notes.id}`)
  await write(a, ['Attendees: Ayesha, Rafi', '', '## Decisions', '', '', '## Next steps', '', ''])
  await a.getByRole('button', { name: 'Details', exact: true }).first().click() // closed: more room for the page
  await r.goto(`/app/p/${notes.id}`)
  await expect(editable(r)).toContainText('Next steps')
  await editable(r).getByText('Next steps').click()
  await r.keyboard.press('ArrowDown')
  await editable(a).getByText('Decisions').click()
  await a.keyboard.press('ArrowDown')
  await r.keyboard.type('S', { delay: 50 }) // his cursor shows from the first frame
  await expect(a.locator('.bn-collaboration-cursor__label', { hasText: 'Rafi Hasan' })).toBeVisible({ timeout: 15_000 })

  await record(a, async () => {
    await a.waitForTimeout(700)
    await Promise.all([
      a.keyboard.type('Each bus sends its position every 10 seconds', { delay: 75 }),
      r.keyboard.type('how the live map to our supervisor on Thursday', { delay: 85 }),
    ])
    await a.waitForTimeout(900)
    void r.goto(`/app/b/${sketch.id}`)
    await a.getByRole('link', { name: 'System architecture' }).first().click()
    await expect(board(a)).toHaveAttribute('data-ready', 'true')
    await expect(board(r)).toHaveAttribute('data-ready', 'true')
    for (const p of [r, a]) await p.getByRole('button', { name: 'Zoom to fit' }).click()
    await a.waitForTimeout(500)
    const box = (await r.locator('.excalidraw canvas.interactive').boundingBox())!
    const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const
    // Rafi circles the live map with the pen
    await r.getByRole('button', { name: 'Pen', exact: true }).click()
    await r.mouse.move(...at(0.55, 0.3), { steps: 12 })
    await r.mouse.move(...at(0.85, 0.595), { steps: 14 })
    await r.mouse.down()
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * 2 * Math.PI
      await r.mouse.move(...at(0.733 + 0.117 * Math.cos(t), 0.595 + 0.1 * Math.sin(t)))
      await r.waitForTimeout(25)
    }
    await r.mouse.up()
    await r.mouse.move(...at(0.62, 0.82), { steps: 14 })
    await a.waitForTimeout(1500)
  })
})
