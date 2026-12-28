import {test, expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'

test('D50 · examine a mixed TXT and recover the same bytes', async ({page})=>{
  const path = resolve('tests/fixtures/d50.txt')
  const original=readFileSync(path)
  await page.goto('/')
  await page.locator('#file').setInputFiles(path)
  const editor=page.locator('#editor')
  await expect(editor).toHaveValue('co\u200Bdice\n👩‍💻\nA\n')
  await page.locator('#uv').click()
  const view=page.locator('#projection')
  await expect(view).toContainText('CRLF')
  await view.getByText('ZWSP',{exact:true}).first().click()
  await expect(page.locator('#inspector')).toContainText('U+200B')
  await expect(page.locator('#inspector')).toContainText('5')
  await page.locator('#uv').click()
  await expect(editor).toBeVisible()
  expect(await editor.evaluate((e:HTMLTextAreaElement)=>[e.selectionStart,e.selectionEnd])).toEqual([2,3])
  const downloaded=page.waitForEvent('download')
  await page.locator('#download').click()
  const data=readFileSync(await (await downloaded).path())
  expect(data.byteLength).toEqual(28)
  expect(data.equals(original)).toBe(true)
})
