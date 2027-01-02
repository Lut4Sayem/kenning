import { expect, test } from '@playwright/test'
import { board } from './boards'

// "Try the live demo" from the landing page: one click, no account, sample pages that can be edited live.
test('a visitor gets an editable demo workspace in one click', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Try the live demo' }).click()
  await expect(page.getByRole('note')).toContainText('deleted after 24 hours', { timeout: 15_000 })
  const editor = page.locator('.bn-editor[contenteditable="true"]')
  await expect(editor).toContainText('Welcome to Kenning')
  await editor.getByText('Welcome to Kenning').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' Hello')
  await expect(page.locator('header [role="status"]')).toHaveText(/Saved/, { timeout: 20_000 })

  await page.getByRole('link', { name: 'System architecture' }).first().click()
  await expect(board(page)).toHaveAttribute('data-live', /rectangle/)

  // the sign-up button leaves the guest session
  await page.getByRole('button', { name: 'Create an account' }).click()
  await expect(page).toHaveURL(/\/app\/register/)
})
