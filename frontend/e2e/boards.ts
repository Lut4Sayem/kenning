import { realNetwork } from './network'
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from '@playwright/test'

// Two real users on one team board, for the board specs. Needs the app on E2E_BASE_URL and the collaboration service.
export interface Person { context: BrowserContext; page: Page; net: Awaited<ReturnType<typeof realNetwork>> }

export const board = (page: Page) => page.locator('[data-board]')
/** The board's live (non-deleted) element types, sorted: the canvas itself has no DOM to read. */
export const live = (page: Page) => board(page)
export const hint = 'Draw with the pen, add shapes, or paste Mermaid code.'

export async function post(request: APIRequestContext, context: BrowserContext, url: string, data?: unknown) {
  const token = (await context.cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? ''
  const res = await request.fetch(url, { method: 'POST', data, headers: { 'X-XSRF-TOKEN': token } })
  expect(res.ok(), `POST ${url} -> ${res.status()}`).toBeTruthy()
  return res.status() === 204 || !(await res.text()) ? null : res.json()
}

export async function person(browser: Browser, name: string): Promise<Person> {
  const context = await browser.newContext()
  const net = await realNetwork(context) // lets a spec cut the live connection for real
  const page = await context.newPage()
  const email = `board-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
  expect((await page.request.post('/api/auth/register', { data: { fullName: name, email, password: 'password123' } })).ok()).toBeTruthy()
  expect((await page.request.post('/api/auth/login', { data: { email, password: 'password123' } })).ok()).toBeTruthy()
  await page.goto('/app') // sets the CSRF cookie
  return { context, page, net }
}

/** Ann makes a team board; Bea joins the team with `role`; both open it and are synced with the live session. */
export async function teamBoard(browser: Browser, role: 'EDITOR' | 'VIEWER') {
  const ann = await person(browser, 'Ann Writer')
  const bea = await person(browser, 'Bea Second')
  const call = (p: Person, url: string, data?: unknown) => post(p.page.request, p.context, url, data)
  const team = await call(ann, '/api/teams', { teamName: 'Thesis group', teamDescription: '' })
  const space = await call(ann, `/api/teams/${team.id}/spaces`, { name: 'Chapters', description: '' })
  const node = await call(ann, `/api/spaces/${space.id}/nodes`, { title: 'Method sketch', type: 'BOARD' })
  const invite = await call(ann, `/api/teams/${team.id}/invite`)
  const request = await call(bea, `/api/team-invites/${invite.inviteCode}/join`)
  await call(ann, `/api/teams/${team.id}/join-requests/${request.id}/accept`, { role })
  for (const p of [ann, bea]) {
    await p.page.goto(`/app/b/${node.id}`)
    await expect(board(p.page)).toHaveAttribute('data-live', '') // the canvas shows the loaded (empty) board
    await expect(board(p.page)).toHaveAttribute('data-ready', 'true') // and this tab has joined the live session
  }
  return { ann, bea, node, call }
}

/** How many live elements the board shows (the canvas has no DOM, so data-live is the readout). */
export const liveCount = async (page: Page) => ((await board(page).getAttribute('data-live')) ?? '').split(',').filter(Boolean).length

/** Pastes `n` small rectangles and ellipses in one go, as Excalidraw clipboard JSON (missing fields are filled in). */
export async function paste(page: Page, n: number) {
  await page.locator('.excalidraw canvas.interactive').click({ position: { x: 5, y: 5 } }) // focus the canvas: it handles the paste
  await page.evaluate((count) => {
    const els = Array.from({ length: count }, (_, i) => ({
      type: i % 2 ? 'ellipse' : 'rectangle',
      x: (i % 50) * 60, y: Math.floor(i / 50) * 60, width: 40, height: 40,
    }))
    const data = new DataTransfer()
    data.setData('text/plain', JSON.stringify({ type: 'excalidraw/clipboard', elements: els, files: {} }))
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, n)
}

export type Tool = 'Rectangle' | 'Ellipse' | 'Pen'

/** Picks a tool from the board's toolbar and drags across the canvas (clear of the style panel on the left). */
export async function draw(page: Page, tool: Tool, from: [number, number], to: [number, number]) {
  await page.getByRole('button', { name: tool, exact: true }).click()
  await drag(page, from, to)
}

export async function drag(page: Page, from: [number, number], to: [number, number]) {
  const box = (await page.locator('.excalidraw canvas.interactive').boundingBox())!
  await page.mouse.move(box.x + from[0], box.y + from[1])
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(box.x + from[0] + ((to[0] - from[0]) * i) / 8, box.y + from[1] + ((to[1] - from[1]) * i) / 8)
  }
  await page.mouse.up()
}
