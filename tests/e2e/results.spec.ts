import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function download(page: Page) {
  const pending = page.waitForEvent('download')
  await page.locator('#download').click()
  return readFile(await (await pending).path())
}

async function selectInA(page: Page, start: number, end: number) {
  const editor = page.locator('#editor')
  await editor.focus()
  await editor.evaluate((input: HTMLTextAreaElement, range: number[]) => {
    input.setSelectionRange(range[0], range[1])
    input.dispatchEvent(new Event('select'))
  }, [start, end])
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('R08 · T03 NFC preserves both originals and locates the full accent sequence', async ({ page }) => {
  const a = page.locator('#editor')
  const b = page.locator('#editorB')
  await a.fill('caffè')
  await page.locator('#compare').click()
  await b.fill('caffe\u0300')
  await expect(page.locator('#compare-exact')).toContainText('Diversi')
  await expect(page.locator('#compare-nfc')).toContainText('Uguali')
  await expect(page.locator('#compare-nfc')).toContainText('NFC cambierebbe B')
  await expect(page.locator('#compare-bytes')).toHaveCount(0)
  await expect(page.locator('#results')).toContainText('U+00E8')
  await expect(page.locator('#results')).toContainText('U+0065 U+0300')
  await expect(page.locator('#results')).toContainText('Punto 5')
  await page.locator('#goToB').click()
  await expect(b).toBeFocused()
  expect(await b.evaluate((input: HTMLTextAreaElement) =>
    input.value.slice(input.selectionStart, input.selectionEnd))).toBe('e\u0300')
  await expect(a).toHaveValue('caffè')
  await expect(b).toHaveValue('caffe\u0300')
})

test('R08 · T04 scripts and a shorter body remain explicit', async ({ page }) => {
  await page.locator('#compare').click()
  await page.locator('#editor').fill('a')
  await page.locator('#editorB').fill('\u0430')
  await expect(page.locator('#results')).toContainText('U+0061 · Latino')
  await expect(page.locator('#results')).toContainText('U+0430 · Cirillico')
  await expect(page.locator('#compare-nfc')).toContainText('Diversi')
  await page.locator('#editorB').fill('a👩‍💻')
  await expect(page.locator('#results')).toContainText('Fine del testo')
  await expect(page.locator('#results')).toContainText('👩‍💻')
})

test('R08 · T05 original bytes stay distinct after a working-copy edit', async ({ page }) => {
  await page.locator('#compare').click()
  await page.locator('#file').setInputFiles({
    name: 'signed.txt', mimeType: 'text/plain', buffer: Buffer.from('\ufeffa'),
  })
  await expect(page.locator('#editor')).toHaveValue('a')
  await expect(page.locator('#compare-bytes')).toHaveCount(0)
  await page.locator('#fileB').setInputFiles({
    name: 'plain.txt', mimeType: 'text/plain', buffer: Buffer.from('a'),
  })
  await expect(page.locator('#compare-exact')).toContainText('Uguali')
  await expect(page.locator('#compare-bytes')).toContainText('Diversi')
  await page.locator('#editorB').fill('ab')
  await expect(page.locator('#compare-exact')).toContainText('Diversi')
  await expect(page.locator('#compare-bytes')).toContainText('Copie modificate · B')
  await expect(page.locator('#compare-bytes')).toContainText('Diversi')
})

test('R08 · T05 two equal editor views can have different imported separators', async ({ page }) => {
  await page.locator('#compare').click()
  await page.locator('#file').setInputFiles({
    name: 'lf.txt', mimeType: 'text/plain', buffer: Buffer.from('a\nb'),
  })
  await expect(page.locator('#editor')).toHaveValue('a\nb')
  await page.locator('#fileB').setInputFiles({
    name: 'crlf.txt', mimeType: 'text/plain', buffer: Buffer.from('a\r\nb'),
  })
  await expect(page.locator('#editorB')).toHaveValue('a\nb')
  await expect(page.locator('#compare-exact')).toContainText('Diversi')
  await expect(page.locator('#compare-nfc')).toContainText('Diversi')
  await expect(page.locator('#compare-bytes')).toContainText('Diversi')
  await expect(page.locator('#results .glyph')).toHaveText(['LF', 'CRLF'])
})

test('R09 · D50 a reversible single edit preserves signature, emoji and separators', async ({ page }) => {
  const original = await readFile('tests/fixtures/d50.txt')
  await page.locator('#file').setInputFiles('tests/fixtures/d50.txt')
  await expect(page.locator('#editor')).toHaveValue('co\u200bdice\n👩‍💻\nA\n')
  await page.locator('#clean').click()
  await expect(page.locator('#rules input:checked')).toHaveCount(0)
  await expect(page.locator('#cleanApply')).toBeDisabled()
  await page.locator('#cleanRule-zwsp').check()
  await page.locator('#cleanPreview').click()
  await expect(page.locator('#cleanStatus')).toContainText('28 → 25 byte')
  await page.locator('#edit-2').uncheck()
  await expect(page.locator('#cleanApply')).toBeDisabled()
  await page.locator('#edit-2').check()
  await page.locator('#cleanApply').click()
  await expect(page.locator('#analyze')).toHaveAttribute('aria-current', 'page')
  const cleaned = Buffer.from('\ufeffcodice\r\n👩‍💻\rA\n')
  expect(await download(page)).toEqual(cleaned)
  await page.locator('#undo').click()
  expect(await download(page)).toEqual(original)
  await page.locator('#redo').click()
  expect(await download(page)).toEqual(cleaned)
  await page.locator('#restore').click()
  expect(await download(page)).toEqual(original)
})

test('R09 · T11 translates a pre-existing selection across CRLF and invalidates a stale preview', async ({ page }) => {
  const body = 'a\u200bb\r\nc\u200bd\u00ad'
  await page.locator('#file').setInputFiles({
    name: 'range.txt', mimeType: 'text/plain', buffer: Buffer.from(body),
  })
  await expect(page.locator('#editor')).toHaveValue(body.replace('\r\n', '\n'))
  await selectInA(page, 4, 8)
  await page.locator('#clean').click()
  await page.locator('#cleanScope').selectOption('selection')
  await page.locator('#cleanRule-zwsp').check()
  await page.locator('#cleanRule-shy').check()
  await page.locator('#cleanPreview').click()
  await expect(page.locator('#edit-6')).toBeChecked()
  await expect(page.locator('#edit-8')).toBeChecked()
  await expect(page.locator('#edit-1')).toHaveCount(0)
  await selectInA(page, 0, 3)
  await expect(page.locator('#cleanApply')).toBeDisabled()
  await selectInA(page, 4, 8)
  await page.locator('#cleanPreview').click()
  await page.locator('#cleanApply').click()
  expect(await download(page)).toEqual(Buffer.from('a\u200bb\r\ncd'))
  await page.locator('#undo').click()
  expect(await download(page)).toEqual(Buffer.from(body))
})

test('R09 · T11 protects the potential accent join until the conflict is excluded', async ({ page }) => {
  const editor = page.locator('#editor')
  await editor.fill('a\u200b\u0300b\u200bc')
  await page.locator('#clean').click()
  await page.locator('#cleanRule-zwsp').check()
  await page.locator('#cleanPreview').click()
  await expect(page.locator('#cleanStatus')).toContainText('conflitti')
  await expect(page.locator('#cleanApply')).toBeDisabled()
  await page.locator('#edit-1').uncheck()
  await page.locator('#cleanApply').click()
  await expect(editor).toHaveValue('a\u200b\u0300bc')
  await page.locator('#restore').click()
  await expect(editor).toHaveValue('a\u200b\u0300b\u200bc')
})

test('R09 · T02 combines selected spaces, trailing ASCII and whole line endings as one action', async ({ page }) => {
  await page.locator('#editor').fill('a\u00a0b\u2009c  \nend ')
  await page.locator('#clean').click()
  await page.locator('#cleanRule-spaces').check()
  await page.locator('#cleanSpaces').selectOption('160')
  await page.locator('#cleanRule-trailing').check()
  await page.locator('#cleanRule-eol').check()
  await page.locator('#cleanEnding').selectOption('CRLF')
  await page.locator('#cleanPreview').click()
  await expect(page.locator('#cleanStatus')).toContainText('5 modifiche')
  await page.locator('#cleanApply').click()
  expect(await download(page)).toEqual(Buffer.from('a b\u2009c\r\nend'))
  await page.locator('#undo').click()
  expect(await download(page)).toEqual(Buffer.from('a\u00a0b\u2009c  \nend '))
})
