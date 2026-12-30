import {expect, test} from '@playwright/test'

test('UV Suite · offline directory, languages and editor state', async ({page, context}) => {
  await page.goto('/')
  await page.locator('#offline[data-ready=true]').waitFor()
  await context.setOffline(true)
  await page.reload()
  const editor = page.locator('#editor')
  const sample = 'co\u200bdice'
  await editor.fill(sample)
  const requests: string[] = []
  const mark = new URL('./mark.svg', page.url()).href
  context.on('request', request => {
    // Switching languages remounts the header and can reload the cached TextUV logo.
    if (request.method() !== 'GET' || request.url() !== mark || request.resourceType() !== 'image') {
      requests.push(request.resourceType())
    }
  })
  for (const [lang, width] of [['it', 320], ['en', 1280]] as const) {
    await page.setViewportSize({width, height: 660})
    await page.locator('#language').click()
    await page.locator('#' + lang).click()
    await page.locator('#suite').click()
    const dialog = page.getByRole('dialog', {name:'UV Suite by Orbita DC'})
    await expect(dialog.locator('.TextUV')).toContainText(lang === 'it' ? 'In uso' : 'In use')
    await expect(dialog.locator('h3')).toHaveText(lang === 'it' ? 'Altri strumenti' : 'Other tools')
    await expect(dialog.locator('li strong')).toHaveText(['TabUV','LinkUV','FileUV','PhotoUV'])
    await expect(dialog.locator('.TabUV')).toContainText('Iride')
    const links = dialog.getByRole('link')
    await expect(links).toHaveCount(4)
    for (const [index, path] of ['tabuv','linkuv','fileuv','photouv'].entries()) {
      const link = links.nth(index)
      await expect(link).toHaveAttribute('href', 'https://0x0dc.github.io/' + path + '/')
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      await expect(link).toHaveAttribute('referrerpolicy', 'no-referrer')
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAccessibleName(lang === 'it' ? /nuova scheda/ : /new tab/)
    }
    const close = dialog.getByRole('button', {name: lang === 'it' ? 'Chiudi' : 'Close'})
    await expect(close).toBeInViewport({ratio: 1})
    await close.click()
    await expect(editor).toHaveValue(sample)
    await expect(page.locator('#filter-hidden b')).toHaveText('1')
  }
  expect(requests).toEqual([])
})
