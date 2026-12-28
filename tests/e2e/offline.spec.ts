import { expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { appendFile, cp, mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'

async function status(page: Page, expected: boolean) {
  await expect(page.locator('#offline')).toHaveAttribute('data-ready', String(expected), { timeout: 20_000 })
}

async function retry(page: Page) {
  await page.locator('#privacy').click()
  await page.locator('#retry').click()
  await status(page, true)
  await page.keyboard.press('Escape')
}

test('T15 · reopen offline in a fresh tab, inspect a local TXT and preserve its bytes', async ({ context, page }) => {
  await page.goto('/')
  await status(page, true)
  await page.locator('#editor').fill('transient-marker-8742')
  const keys = await page.evaluate(async () => {
    const names = (await caches.keys()).filter(key => key.startsWith('textuv:'))
    const cache = await caches.open(names[0]!)
    return (await cache.keys()).map(request => request.url)
  })
  expect(keys.some(url => url.endsWith('/LICENSE-UNICODE.txt'))).toBe(true)
  expect(keys.every(url => /\/(?:index\.html|mark\.svg|LICENSE-UNICODE\.txt|assets\/[\w./-]+)$/.test(url))).toBe(true)
  expect(keys.join(' ')).not.toContain('transient-marker-8742')
  await page.close()
  await context.setOffline(true)
  const reopened = await context.newPage()
  await reopened.goto('/')
  await status(reopened, true)
  await expect(reopened.locator('#editor')).toHaveValue('')
  await expect(reopened.locator('#title')).toHaveText('Analizza testo')
  const path = resolve('tests/fixtures/d50.txt')
  await reopened.locator('#file').setInputFiles(path)
  await reopened.locator('#uv').click()
  await reopened.locator('#projection').getByText('ZWSP', { exact: true }).first().click()
  await expect(reopened.locator('#inspector')).toContainText('U+200B')
  await expect(reopened.locator('#inspector')).toContainText('ZERO WIDTH SPACE')
  await reopened.locator('#uv').click()
  const download = async () => {
    const pending = reopened.waitForEvent('download')
    await reopened.locator('#download').click()
    return readFile(await (await pending).path())
  }
  const original = await readFile(path)
  expect(await download()).toEqual(original)
  await reopened.locator('#clean').click()
  await reopened.locator('#cleanRule-zwsp').check()
  await reopened.locator('#cleanPreview').click()
  await reopened.locator('#cleanApply').click()
  expect(await download()).toEqual(Buffer.concat([original.subarray(0, 5), original.subarray(8)]))
  await reopened.locator('#restore').click()
  expect(await download()).toEqual(original)
  await reopened.locator('#language').click()
  await reopened.locator('#en').click()
  await reopened.locator('#examples').click()
  await reopened.locator('#sample1').click()
  await reopened.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(reopened.locator('#compare-exact strong')).toHaveText('Different')
  await expect(reopened.locator('#compare-nfc strong')).toHaveText('Equal')
})

test('T15 · eviction invalidates readiness and a retry repairs the cache without a reload', async ({ page }) => {
  await page.goto('/')
  await status(page, true)
  await page.locator('#editor').fill('keep this edit')
  const deleted = await page.evaluate(async () => {
    const name = (await caches.keys()).find(key => key.startsWith('textuv:'))!
    const cache = await caches.open(name)
    const result = await cache.delete(new URL('./LICENSE-UNICODE.txt', document.baseURI).href, { ignoreVary: true })
    window.dispatchEvent(new Event('pageshow'))
    return result
  })
  expect(deleted).toBe(true)
  await status(page, false)
  await retry(page)
  await expect(page.locator('#editor')).toHaveValue('keep this edit')
})

test('T15 · incomplete installation and interrupted update under a project subpath', async ({ page, context }) => {
  test.setTimeout(60_000)
  // Use a loopback origin so worker requests also see the deliberate failure.
  const next = await mkdtemp(join(tmpdir(), 'textuv-update-'))
  const scope = '/tools/textuv/'
  let root = resolve('dist')
  let blocked = true
  let failures = 0
  const types: Record<string, string> = {
    '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.js': 'text/javascript',
  }
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const file = resolve(root, path.slice(scope.length) || 'index.html')
    if (!path.startsWith(scope) || !file.startsWith(root + sep)) return res.writeHead(404).end()
    if (blocked && path === scope + 'LICENSE-UNICODE.txt') {
      failures++
      return res.writeHead(503).end()
    }
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'text/plain', 'Cache-Control': 'no-store' }).end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  try {
    await cp(root, next, { recursive: true })
    await appendFile(join(next, 'index.html'), '\n<!-- test update -->\n')
    execFileSync(process.execPath, ['scripts/offline.mjs', next])
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Loopback server unavailable')
    const url = 'http://127.0.0.1:' + address.port + scope
    await page.goto(url)
    await expect.poll(() => failures).toBeGreaterThan(0)
    await status(page, false)
    await expect.poll(() => page.evaluate(async () => !(await navigator.serviceWorker.getRegistration())?.installing)).toBe(true)
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(false)
    await page.locator('#editor').fill('keep this update')
    blocked = false
    await retry(page)
    const previous = await page.evaluate(() => caches.keys())
    expect(previous).toHaveLength(1)
    root = next
    blocked = true
    const before = failures
    const state = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      const outcome = new Promise<string>(resolve => {
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing!
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' || worker.state === 'redundant') resolve(worker.state)
          })
        }, { once: true })
      })
      await registration.update()
      return outcome
    })
    expect(state).toBe('redundant')
    expect(failures).toBeGreaterThan(before)
    expect(await page.evaluate(() => caches.keys())).toEqual(previous)
    await expect(page.locator('#editor')).toHaveValue('keep this update')
    await page.close()
    await context.setOffline(true)
    const reopened = await context.newPage()
    await reopened.goto(url)
    await status(reopened, true)
    await expect(reopened.locator('#editor')).toHaveValue('')
  } finally {
    server.close()
    server.closeAllConnections()
    await rm(next, { recursive: true, force: true })
  }
})
