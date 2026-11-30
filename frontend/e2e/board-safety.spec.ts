import { expect, test } from '@playwright/test'
import { liveCount, paste, post, teamBoard } from './boards'

// Size limits and the large-delete snapshot. The collaboration service runs with COLLAB_MAX_STATE_BYTES=60000
// (playwright.config.ts locally, ci.yml in CI), so a few dozen shapes fill a board.
test.setTimeout(90_000)

const saveState = (page: import('@playwright/test').Page) => page.locator('header [role="status"]')

test('continue in a new board shows a chip to others', async ({ browser }) => {
  const { ann, bea } = await teamBoard(browser, 'EDITOR')
  await paste(ann.page, 200) // fills the board to the warning level
  await expect(ann.page.getByRole('alert').filter({ hasText: 'Continue in a new board' })).toBeVisible({ timeout: 15_000 })
  const old = ann.page.url()
  await ann.page.getByRole('button', { name: 'Continue in a new board' }).click()
  await expect(ann.page).not.toHaveURL(old) // Ann lands on the new board
  const chip = bea.page.getByRole('status').filter({ hasText: 'Continued in' })
  await expect(chip).toBeVisible({ timeout: 10_000 })
  await expect(chip.getByRole('link', { name: 'Method sketch (2)' })).toBeVisible()
})

test('select-all delete creates a version and restore brings everything back', async ({ browser }) => {
  const { ann, node } = await teamBoard(browser, 'EDITOR')
  const count = 40
  await paste(ann.page, count)
  await expect.poll(() => liveCount(ann.page)).toBe(count)
  await expect(saveState(ann.page)).toHaveText('Saved') // stored: the delete is measured against this

  await ann.page.locator('.excalidraw canvas.interactive').click({ position: { x: 5, y: 5 } })
  await ann.page.keyboard.press('Control+a')
  await ann.page.keyboard.press('Delete')
  await expect.poll(() => liveCount(ann.page)).toBe(0)
  await expect(saveState(ann.page)).toHaveText('Saved')

  const versions = () => ann.page.request.get(`/api/nodes/${node.id}/versions`).then((r) => r.json() as Promise<{ id: string; name: string | null }[]>)
  await expect.poll(async () => (await versions()).some((v) => v.name === 'Before a large delete')).toBe(true)
  const snapshot = (await versions()).find((v) => v.name === 'Before a large delete')!
  await post(ann.page.request, ann.context, `/api/versions/${snapshot.id}/restore`)
  await expect.poll(() => liveCount(ann.page), { timeout: 15_000 }).toBe(count)
})
