import { expect, test } from '@playwright/test'
import { board, person, post } from './boards'

// Bengali text on a board: drawn with the bundled Noto Sans Bengali subset, measured to fit, and carried into the exported SVG.
// Needs the app on E2E_BASE_URL and the collaboration service.
test.setTimeout(90_000)

const words = 'আমাদের পরিকল্পনা'

test('bangla text renders and exports', async ({ browser }) => {
  const { page, context } = await person(browser, 'Ann Writer')
  const call = (url: string, data?: unknown) => post(page.request, context, url, data)
  const team = await call('/api/teams', { teamName: 'Thesis group', teamDescription: '' })
  const space = await call(`/api/teams/${team.id}/spaces`, { name: 'Chapters', description: '' })
  const node = await call(`/api/spaces/${space.id}/nodes`, { title: 'Plan', type: 'BOARD' })

  await page.goto(`/app/b/${node.id}`)
  await expect(board(page)).toHaveAttribute('data-ready', 'true')
  // the subset is loaded before the canvas draws, for both of Excalidraw's text families
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.unicodeRange.includes('980') && /Excalifont|Nunito/.test(f.family)).map((f) => `${f.family.replace(/"/g, '')}:${f.status}`).sort())
  expect(loaded).toEqual(['Excalifont:loaded', 'Nunito:loaded'])

  await page.getByRole('button', { name: 'Text', exact: true }).click()
  await page.locator('.excalidraw canvas.interactive').click({ position: { x: 600, y: 300 } })
  await page.keyboard.insertText(words)
  // the text box is measured with the Bengali font: it has a width and the words fit on one line
  const box = page.locator('textarea.excalidraw-wysiwyg')
  const size = await box.evaluate((el) => ({ width: el.clientWidth, scroll: el.scrollWidth, lines: Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight)) }))
  expect(size.width).toBeGreaterThan(0)
  expect(size.scroll).toBeLessThanOrEqual(size.width + 1)
  expect(size.lines).toBe(1)
  await page.keyboard.press('Escape')
  await expect(board(page)).toHaveAttribute('data-live', 'text')

  // the text box is drawn: the same-sized patch of canvas looks different where the words are than where nothing is
  // (shortcut: no pixel baseline, glyph rendering differs per OS; add a Linux baseline if this ever needs to catch shaping bugs)
  const c = (await page.locator('.excalidraw canvas.static').boundingBox())!
  const patch = (dy: number) => page.screenshot({ clip: { x: c.x + 590, y: c.y + 285 + dy, width: 200, height: 40 } })
  expect((await patch(0)).equals(await patch(200))).toBe(false)

  // the exported preview carries the font, only because the text needs it
  const put = page.waitForRequest((r) => r.url().endsWith(`/api/nodes/${node.id}/preview`) && r.method() === 'PUT')
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange')) // hiding the tab uploads the preview
  })
  const svg = (await put).postData() ?? ''
  expect(svg).toContain(words)
  expect(svg).toMatch(/@font-face\{font-family:KfBengali;src:url\(data:font\/woff2;base64,/)
  await context.close()
})
