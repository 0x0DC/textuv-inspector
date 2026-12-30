import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Run the applicable WCAG A and AA rules through 2.2. Manual checks remain essential.
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const sample = 'co\u200bdice \u{1f469}\u200d\u{1f4bb}\nA\u00a0B\u202e'

async function checkView(page: Page, name: string, mobile: boolean) {
  await test.step(name, async () => {
    if (mobile) {
      const layout = await page.evaluate(() => {
        const viewport = document.documentElement.clientWidth
        const controls = document.querySelectorAll<HTMLElement>(
          'button, textarea, select, summary, input:not([type="hidden"])',
        )
        const outside = Array.from(controls).filter(control => {
          const box = control.getBoundingClientRect()
          return box.width > 0 && (box.left < -1 || box.right > viewport + 1)
        }).map(control => control.id || control.className || control.tagName)
        return {overflow: document.documentElement.scrollWidth - viewport, outside}
      })
      expect.soft(layout, name + ' at 320 CSS pixels').toEqual({overflow: 0, outside: []})
    }
    const {violations} = await new AxeBuilder({page}).withTags(tags).analyze()
    // Report rule IDs and selectors only. Avoid copying snapshots of the editor into logs.
    const failures = violations.map(rule => ({
      rule: rule.id, targets: rule.nodes.map(node => node.target),
    }))
    expect.soft(failures, name + ' · axe WCAG A/AA').toEqual([])
  })
}

for (const mobile of [false, true]) {
  const size = mobile ? '320px · English' : 'desktop · Italian'
  test('T14 · axe checks across views · ' + size, async ({page}) => {
    if (mobile) await page.setViewportSize({width: 320, height: 690})
    await page.goto('/')
    if (mobile) {
      await page.locator('#language').click()
      await page.locator('#en').click()
    }
    await expect(page.locator('html')).toHaveAttribute('lang', mobile ? 'en' : 'it')
    await expect(page.locator('#editor')).toBeVisible()
    await checkView(page, 'Empty editor', mobile)
    await page.locator('#suite').press('Enter')
    await expect(page.getByRole('dialog', {name:'UV Suite by Orbita DC'})).toBeVisible()
    await checkView(page, 'UV Suite directory', mobile)
    await page.keyboard.press('Escape')
    await expect(page.locator('#suite')).toBeFocused()

    await page.locator('#editor').fill(sample)
    await expect(page.locator('#filter-hidden b')).toHaveText('2')
    await checkView(page, 'Analysis with findings', mobile)

    await page.locator('#uv').click()
    await page.locator('#projection').getByText('ZWSP', {exact: true}).click()
    await expect(page.locator('#inspector')).toContainText('U+200B')
    await page.locator('#inspector summary').click()
    await checkView(page, 'UV and expanded inspector', mobile)

    await page.locator('#compare').click()
    await page.locator('#editorB').fill('codice')
    await expect(page.locator('#compare-exact')).toBeVisible()
    await checkView(page, 'Comparison', mobile)

    await page.locator('#clean').click()
    await page.locator('#cleanRule-zwsp').check()
    await page.locator('#cleanPreview').click()
    await expect(page.locator('#edit-2')).toBeVisible()
    await checkView(page, 'Cleanup preview', mobile)

    await page.locator('#settings').click()
    await expect(page.locator('dialog')).toBeVisible()
    await checkView(page, 'Settings dialog', mobile)
  })
}

test('T14 · keyboard inspection, focus return and original selection', async ({page}) => {
  await page.goto('/')
  const editor = page.locator('#editor')
  await editor.fill('A\u200bB')
  await editor.press('End')
  await expect(page.locator('#filter-hidden b')).toHaveText('1')
  await page.locator('#uv').press('Enter')
  await expect(page.locator('#projection')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('#c2')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('#c1')).toBeFocused()
  await expect(page.locator('#inspector')).toContainText('U+200B')
  await page.keyboard.press('Tab')
  await expect(page.locator('#inspector .ci-close')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#inspector')).toBeHidden()
  await expect(page.locator('#c1')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#inspector')).toContainText('U+0042')
  await page.keyboard.press('Escape')
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('A\u200bB')
  expect(await editor.evaluate((input: HTMLTextAreaElement) => [input.selectionStart, input.selectionEnd])).toEqual([2, 3])

  await page.locator('#examples').press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.locator('#sample0')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#examples')).toBeFocused()
  await page.locator('#settings').press('Enter')
  await expect(page.locator('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toBeHidden()
  await expect(page.locator('#settings')).toBeFocused()
})
