import { expect, test } from '@playwright/test'
import { board, draw, person, post } from './boards'

// A board shown inside a page: /board makes it, the preview follows edits, Open and Back, and no Excalidraw until it is opened.
// Needs the app on E2E_BASE_URL and the collaboration service.
test.setTimeout(120_000)

const chunk = /BoardView|excalidraw/i

test('/board makes a child board that previews, opens and returns to the same spot, without loading Excalidraw on the page', async ({ browser }) => {
  const { page, context } = await person(browser, 'Ann Writer')
  const call = (url: string, data?: unknown) => post(page.request, context, url, data)
  const team = await call('/api/teams', { teamName: 'Thesis group', teamDescription: '' })
  const space = await call(`/api/teams/${team.id}/spaces`, { name: 'Chapters', description: '' })
  const node = await call(`/api/spaces/${space.id}/nodes`, { title: 'Chapter 3 plan' })

  const scripts: string[] = []
  page.on('request', (r) => r.resourceType() === 'script' && scripts.push(r.url()))

  await page.goto(`/app/p/${node.id}`)
  const editor = page.locator('.bn-editor[contenteditable="true"]')
  await editor.click()
  // enough lines that the board block sits below the fold, so Back has a scroll position to restore
  for (let i = 0; i < 40; i++) await page.keyboard.press('Enter')
  await page.keyboard.type('/board')
  await page.keyboard.press('Enter')

  const block = page.locator('.kf-board-block')
  await expect(block.getByRole('button', { name: 'Open' })).toBeVisible() // the board exists: "Creating board…" is gone
  expect(scripts.filter((u) => chunk.test(u))).toEqual([]) // nothing of Excalidraw on the page with the board block

  // open it, draw, and come back with the page where we left it
  await block.getByRole('button', { name: 'Open' }).scrollIntoViewIfNeeded()
  const left = await page.locator('#main').evaluate((el) => el.scrollTop)
  expect(left).toBeGreaterThan(0) // the page is scrolled when we leave it
  await block.getByRole('button', { name: 'Open' }).click()
  await expect(page).toHaveURL(/\/app\/b\//)
  await expect(board(page)).toHaveAttribute('data-ready', 'true')
  expect(scripts.some((u) => chunk.test(u))).toBe(true) // the check above could fail: opening the board does load it
  const boardId = new URL(page.url()).pathname.split('/').pop()!
  await draw(page, 'Rectangle', [480, 250], [600, 330])
  await expect(board(page)).toHaveAttribute('data-live', /.+/)

  const uploaded = page.waitForResponse((r) => r.url().endsWith(`/api/nodes/${boardId}/preview`) && r.request().method() === 'PUT')
  await page.goBack() // leaving the board uploads its preview
  expect((await uploaded).ok()).toBeTruthy()
  await expect(page).toHaveURL(new RegExp(`/app/p/${node.id}$`))
  await expect(page.getByRole('button', { name: 'Open' })).toBeVisible()
  const main = page.locator('#main')
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(0) // restored, not back at the top

  // a fresh load of the page shows the saved preview, still without Excalidraw
  scripts.length = 0
  await page.reload()
  const preview = page.locator('img.kf-board-preview')
  await expect(preview).toBeVisible()
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  expect(scripts.filter((u) => chunk.test(u))).toEqual([])
  await context.close()
})
