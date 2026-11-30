import { expect, test } from '@playwright/test'
import { draw, live, post, teamBoard } from './boards'

// Boards keep drawing made offline on the device and merge it when the connection is back.
// Needs the app on E2E_BASE_URL and the collaboration service it points to.
test.setTimeout(90_000)

const saveState = (page: import('@playwright/test').Page) => page.locator('header [role="status"]')
const OFFLINE = 'Offline: changes kept on this device'

test('draw offline, the copy is kept on the device, and it merges on reconnect', async ({ browser }) => {
  const { ann, bea } = await teamBoard(browser, 'EDITOR')
  await draw(ann.page, 'Rectangle', [480, 250], [600, 330])
  await expect(live(bea.page)).toHaveAttribute('data-live', 'rectangle', { timeout: 2000 })

  await bea.net.setOffline(true)
  await draw(bea.page, 'Ellipse', [480, 400], [600, 480])
  await expect(saveState(bea.page)).toHaveText(OFFLINE) // the session is gone; the drawing is kept on this device
  await expect(live(bea.page)).toHaveAttribute('data-live', 'ellipse,rectangle')
  await draw(ann.page, 'Rectangle', [680, 250], [780, 330]) // meanwhile, the other side keeps drawing
  await expect(live(ann.page)).toHaveAttribute('data-live', 'rectangle,rectangle')
  await expect(saveState(bea.page)).toHaveText(OFFLINE) // still only on the device

  await bea.net.setOffline(false)
  await expect(saveState(bea.page)).toHaveText('Saved', { timeout: 15_000 })
  await expect(live(ann.page)).toHaveAttribute('data-live', 'ellipse,rectangle,rectangle', { timeout: 15_000 })
  await expect(live(bea.page)).toHaveAttribute('data-live', 'ellipse,rectangle,rectangle')
})

test('a restore while this tab drew offline shows the notice (4409)', async ({ browser }) => {
  const { ann, bea, node } = await teamBoard(browser, 'EDITOR')
  await draw(ann.page, 'Rectangle', [480, 250], [600, 330])
  await expect(saveState(ann.page)).toHaveText('Saved')
  const v1 = await post(ann.page.request, ann.context, `/api/nodes/${node.id}/versions`, { name: 'First sketch' })
  await draw(ann.page, 'Ellipse', [680, 250], [780, 330])
  await expect(live(bea.page)).toHaveAttribute('data-live', 'ellipse,rectangle', { timeout: 2000 })
  await expect(saveState(ann.page)).toHaveText('Saved')

  await bea.net.setOffline(true)
  await draw(bea.page, 'Rectangle', [480, 400], [600, 480])
  await expect(saveState(bea.page)).toHaveText(OFFLINE)
  await post(ann.page.request, ann.context, `/api/versions/${v1.id}/restore`)

  await bea.net.setOffline(false)
  await expect(bea.page.getByText('Your unsaved changes were kept as a private version because this page was restored')).toBeVisible({ timeout: 15_000 })
  await expect(live(bea.page)).toHaveAttribute('data-live', 'rectangle', { timeout: 15_000 }) // the restored board, not a merge into it
})
