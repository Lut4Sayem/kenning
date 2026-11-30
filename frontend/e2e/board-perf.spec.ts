import { expect, test } from '@playwright/test'
import { live, teamBoard } from './boards'

// Not in CI or the default run (grepInvert @perf). Run with `npm run e2e:perf` against the local app + collab service.
// A 2,000-element board, pan and zoom under a 4x CPU throttle (a 4 GB laptop); prints frame-time percentiles.
test.setTimeout(180_000)

const ELEMENTS = 2000

test('2,000 elements: pan and zoom frame times @perf', async ({ browser }, info) => {
  const { ann } = await teamBoard(browser, 'EDITOR')
  const page = ann.page

  // Paste Excalidraw clipboard JSON in one go; it fills in every missing field.
  await page.evaluate((n) => {
    const els = Array.from({ length: n }, (_, i) => ({
      type: i % 2 ? 'ellipse' : 'rectangle',
      x: (i % 50) * 60, y: Math.floor(i / 50) * 60, width: 40, height: 40,
    }))
    const data = new DataTransfer()
    data.setData('text/plain', JSON.stringify({ type: 'excalidraw/clipboard', elements: els, files: {} }))
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, ELEMENTS)
  await expect.poll(async () => ((await live(page).getAttribute('data-live')) ?? '').split(',').length, { timeout: 60_000 }).toBe(ELEMENTS)

  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const box = (await page.locator('.excalidraw canvas.interactive').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)

  const measure = async (gesture: () => Promise<void>) => {
    await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __run: boolean }
      w.__frames = []
      w.__run = true
      let last = performance.now()
      const tick = (t: number) => {
        w.__frames.push(t - last)
        last = t
        if (w.__run) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await gesture()
    const frames = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __run: boolean }
      w.__run = false
      return w.__frames.slice(1)
    })
    const s = [...frames].sort((a, b) => a - b)
    const at = (p: number) => Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))])
    return { frames: s.length, p50: at(0.5), p95: at(0.95), max: Math.round(s[s.length - 1]) }
  }

  const pan = await measure(async () => {
    for (let i = 0; i < 40; i++) await page.mouse.wheel(i % 2 ? 60 : -60, 40)
  })
  const zoom = await measure(async () => {
    await page.keyboard.down('Control')
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, i < 10 ? -120 : 120)
    await page.keyboard.up('Control')
  })
  const report = `${ELEMENTS} elements, 4x CPU: pan ${JSON.stringify(pan)} ms, zoom ${JSON.stringify(zoom)} ms`
  console.log(report)
  info.annotations.push({ type: 'perf', description: report })
})
