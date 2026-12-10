import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { board, post } from './boards'

// README screenshots, not a test: run on purpose with `npm run shots` (skipped by the default run, grepInvert @shots).
// Needs the local app + collaboration service, like the other e2e specs. Writes WebP files to Docs/screenshots/.
test.setTimeout(240_000)

const OUT = '../Docs/screenshots'
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
const MAX_BYTES = 400 * 1024

type Theme = 'light' | 'dark'
interface Person { page: Page; name: string }

async function person(browser: Browser, name: string, theme: Theme, viewport = DESKTOP): Promise<Person> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: theme })
  await context.addInitScript((t) => { if (!localStorage.getItem('kf.theme')) localStorage.setItem('kf.theme', t) }, theme)
  const page = await context.newPage()
  const email = `shots-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
  expect((await page.request.post('/api/auth/register', { data: { fullName: name, email, password: 'password123' } })).ok()).toBeTruthy()
  expect((await page.request.post('/api/auth/login', { data: { email, password: 'password123' } })).ok()).toBeTruthy()
  await page.goto('/app') // sets the CSRF cookie
  return { page, name }
}

const call = (p: Person, url: string, data?: unknown) => post(p.page.request, p.page.context(), url, data)

/** Screenshot -> WebP through the browser's own encoder (no image library), lowering quality until it fits. */
async function save(page: Page, file: string) {
  await page.mouse.move(0, 0) // no stray hover state
  await page.waitForTimeout(400)
  const png = (await page.screenshot()).toString('base64')
  const scratch = await page.context().newPage()
  let webp = ''
  for (const q of [0.86, 0.8, 0.72, 0.64, 0.56]) {
    webp = await scratch.evaluate(async ([src, quality]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${src}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      c.getContext('2d')!.drawImage(img, 0, 0)
      return c.toDataURL('image/webp', Number(quality)).split(',')[1]
    }, [png, String(q)] as const)
    if (webp.length * 0.75 <= MAX_BYTES) break
  }
  await scratch.close()
  mkdirSync(OUT, { recursive: true })
  writeFileSync(`${OUT}/${file}`, Buffer.from(webp, 'base64'))
}

const editable = (page: Page) => page.locator('.bn-editor[contenteditable="true"]')

/** Types lines into the editor; BlockNote turns "# ", "- ", "[] ", "> " and "```" into blocks. */
async function write(page: Page, lines: string[]) {
  await editable(page).click()
  for (const line of lines) {
    if (line === '') await page.keyboard.press('Enter')
    else {
      // type the markdown prefix (it triggers the block), insert the rest at once: one live update per line,
      // so fast typing never trips the collaboration service's per-connection message limit
      const prefix = /^(#{1,3} |- |\[\] |> )/.exec(line)?.[0] ?? ''
      if (prefix) await page.keyboard.type(prefix, { delay: 30 })
      await page.keyboard.insertText(line.slice(prefix.length))
    }
    await page.waitForTimeout(150)
  }
}

test('README screenshots @shots', async ({ browser }) => {
  // A thesis team: Ayesha owns it, Rafi edits.
  const ayesha = await person(browser, 'Ayesha Rahman', 'light')
  const rafi = await person(browser, 'Rafi Hasan', 'light')
  const team = await call(ayesha, '/api/teams', { teamName: 'Thesis group', teamDescription: 'Final-year project on campus bus tracking' })
  const space = await call(ayesha, `/api/teams/${team.id}/spaces`, { name: 'Final report', description: '' })
  const invite = await call(ayesha, `/api/teams/${team.id}/invite`)
  const request = await call(rafi, `/api/team-invites/${invite.inviteCode}/join`)
  await call(ayesha, `/api/teams/${team.id}/join-requests/${request.id}/accept`, { role: 'EDITOR' })

  const node = (title: string, type?: 'BOARD', parentId?: string) => call(ayesha, `/api/spaces/${space.id}/nodes`, { title, type, parentId })
  const api = await node('API design notes')
  await call(ayesha, `/api/nodes/${api.id}`, { tags: ['spring', 'api'], color: 'blue' }).catch(() => {})
  const board1 = await node('System architecture', 'BOARD')
  const sync = await node('Weekly sync, 8 December')
  await node('Literature review')
  await node('Survey results', undefined, sync.id)
  const bangla = await node('সাক্ষাৎকারের সারাংশ') // "Interview summary"

  // Rich page content, typed for real so it goes through the live session and gets saved.
  const page = ayesha.page
  await page.goto(`/app/p/${api.id}`)
  await write(page, [
    'The tracker app talks to one REST API. Each endpoint does one thing and returns JSON.', '',
    '## Endpoints', '',
    '- GET /api/buses returns every bus with its last known position', '',
    'POST /api/positions takes a GPS fix from a bus every 10 seconds', '',
    'GET /api/routes/{id}/eta returns arrival times for each stop', '', '',
    '## Open questions', '',
    '[] Rate-limit position updates per device', '',
    'Decide how long to keep raw GPS history', '', '',
    '> Keep one endpoint per action. It keeps the client simple.',
  ])
  await expect(page.locator('header [role="status"]')).toHaveText(/Saved/, { timeout: 20_000 })

  await page.goto(`/app/p/${sync.id}`)
  await write(page, ['Attendees: Ayesha, Rafi', '', '- Demo the live map to the supervisor on Thursday', '', 'Rafi finishes the ETA endpoint'])
  await page.goto(`/app/p/${bangla.id}`)
  await write(page, [
    'বাস চালক ও শিক্ষার্থীদের সাথে পাঁচটি সাক্ষাৎকার নেওয়া হয়েছে।', '',
    '- বেশিরভাগ শিক্ষার্থী বাসের সঠিক সময় জানতে চায়', '',
    'চালকেরা ফোনে অ্যাপ চালাতে রাজি',
  ])
  await expect(page.locator('header [role="status"]')).toHaveText(/Saved/, { timeout: 20_000 })
  await call(ayesha, `/api/nodes/${api.id}/publish`).catch(() => {})

  // Board: a flowchart from Mermaid, then both people on it.
  await page.goto(`/app/b/${board1.id}`)
  await expect(board(page)).toHaveAttribute('data-ready', 'true')
  await page.getByRole('button', { name: 'Mermaid', exact: true }).click()
  await page.getByRole('textbox').fill([
    'flowchart LR',
    '  Bus[Bus app] -->|GPS| API[API]',
    '  Student[Student app] -->|ETA| API',
    '  API --> DB[Database]',
    '  API --> Map[Live map]',
  ].join('\n'))
  await page.getByRole('button', { name: 'Insert' }).click()
  await expect(board(page)).toHaveAttribute('data-live', /rectangle/)
  await page.getByRole('button', { name: 'Zoom to fit' }).click().catch(() => {})
  await page.waitForTimeout(2500) // let the save and the preview settle

  // 1. Landing page (light)
  const visitor = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 2, colorScheme: 'light' })
  const landing = await visitor.newPage()
  await landing.goto('/')
  await landing.evaluate(() => document.fonts.ready)
  await save(landing, 'landing.webp')
  await visitor.close()

  // 2. Home (light)
  await page.goto('/app/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('API design notes').first()).toBeVisible()
  await save(page, 'home.webp')

  // 3. A page with rich content and live presence (light): Rafi has it open and his caret shows.
  await page.goto(`/app/p/${api.id}`)
  await rafi.page.goto(`/app/p/${api.id}`)
  await editable(rafi.page).getByText('Rate-limit position updates').click()
  await rafi.page.keyboard.press('End')
  await editable(page).getByText('Each endpoint does one thing').click()
  await rafi.page.keyboard.insertText(' (per bus)') // a real edit, so his named cursor shows
  await expect(page.locator('.bn-collaboration-cursor__label', { hasText: 'Rafi Hasan' })).toBeVisible({ timeout: 15_000 })
  await save(page, 'page-live.webp')

  // 4. Whiteboard (dark), with Rafi's named cursor.
  await page.evaluate(() => localStorage.setItem('kf.theme', 'dark'))
  await page.goto(`/app/b/${board1.id}`)
  await expect(board(page)).toHaveAttribute('data-ready', 'true')
  await page.getByRole('button', { name: 'Zoom to fit' }).click().catch(() => {})
  await rafi.page.goto(`/app/b/${board1.id}`)
  await expect(board(rafi.page)).toHaveAttribute('data-ready', 'true')
  const box = (await rafi.page.locator('.excalidraw canvas.interactive').boundingBox())!
  for (let i = 0; i < 6; i++) await rafi.page.mouse.move(box.x + box.width * 0.62 + i * 12, box.y + box.height * 0.8)
  await expect(page.locator('[data-cursors="Rafi Hasan"]')).toHaveCount(1, { timeout: 5000 })
  await page.waitForTimeout(600)
  await save(page, 'board-dark.webp')

  // 5. Command palette with a Bangla search (dark)
  await page.goto('/app/')
  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Search pages and actions' })
  await expect(palette).toBeVisible()
  await page.keyboard.type('সাক্ষাৎকারের')
  await expect(palette.getByRole('option', { name: /সাক্ষাৎকারের সারাংশ/ })).toBeVisible({ timeout: 30_000 })
  await expect(palette.getByText('Searching…').or(palette.getByText('Searching...'))).toHaveCount(0, { timeout: 30_000 })
  await save(page, 'palette-bangla-dark.webp')

  // 6. Page view at 390px (dark)
  const phone = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 2, colorScheme: 'dark' })
  await phone.addInitScript(() => localStorage.setItem('kf.theme', 'dark'))
  await phone.addCookies(await page.context().cookies())
  const mobile = await phone.newPage()
  await mobile.goto(`/app/p/${api.id}`)
  await expect(mobile.locator('.bn-editor')).toContainText('Endpoints')
  await save(mobile, 'page-mobile-dark.webp')
})
