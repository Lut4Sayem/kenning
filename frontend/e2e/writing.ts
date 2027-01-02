import type { Page } from '@playwright/test'

export const editable = (page: Page) => page.locator('.bn-editor[contenteditable="true"]')

/** Types lines into the editor; BlockNote turns "# ", "- ", "[] ", "> " and "```" into blocks. */
export async function write(page: Page, lines: string[]) {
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
