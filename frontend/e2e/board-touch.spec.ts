import { expect, test } from '@playwright/test'
import { board, liveCount, person, post } from './boards'

// Touch project only (playwright.config.ts). Chromium has no multi-touch API, so the fingers come from DevTools.
test('two-finger pinch zooms without drawing', async ({ browser }) => {
  const ann = await person(browser, 'Ann Writer')
  const { page } = ann
  const team = await post(page.request, ann.context, '/api/teams', { teamName: 'Pinch group', teamDescription: '' })
  const space = await post(page.request, ann.context, `/api/teams/${team.id}/spaces`, { name: 'Sketches', description: '' })
  const node = await post(page.request, ann.context, `/api/spaces/${space.id}/nodes`, { title: 'Pinch board', type: 'BOARD' })
  await page.goto(`/app/b/${node.id}`)
  await expect(board(page)).toHaveAttribute('data-ready', 'true')
  const zoom = page.getByRole('button', { name: 'Reset zoom' })
  await expect(zoom).toHaveText('100%')

  await page.getByRole('button', { name: 'Rectangle', exact: true }).click() // a tool that would draw under one finger
  const box = (await page.locator('.excalidraw canvas.interactive').boundingBox())!
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: string, gap: number | null) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: gap === null ? [] : [{ x: cx - gap, y: cy, id: 1 }, { x: cx + gap, y: cy, id: 2 }],
    })
  await touch('touchStart', 40)
  for (let gap = 50; gap <= 160; gap += 10) await touch('touchMove', gap)
  await touch('touchEnd', null)

  await expect(zoom).not.toHaveText('100%')
  expect(await liveCount(page)).toBe(0)
})
