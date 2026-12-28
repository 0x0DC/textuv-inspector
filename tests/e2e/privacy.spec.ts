import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { once } from 'node:events'
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

// Keep raw request data out of reports. Each marker belongs to a different source.
const markers = ['UV9txt7Kq2', 'UV9file3Wz8', 'UV9side6Pj4']
const variants = markers.flatMap(value => [
  value, encodeURIComponent(value), Buffer.from(value).toString('base64').replace(/=+$/, ''),
  Buffer.from(value).toString('hex'), Array.from(value, c => '%' + c.charCodeAt(0).toString(16)).join(''),
])
const leaked = (value: string) => variants.some(needle => value.toLowerCase().includes(needle.toLowerCase()))

/** A loopback receiver sees requests even when Playwright cannot observe a worker. */
async function observe(context: BrowserContext) {
  const files = (await readdir('dist', { recursive: true })).map(p => '/' + p.replaceAll('\\', '/'))
  const allowed = new Set(['/', '/favicon.ico', ...files.filter(path =>
    /^\/(?:index\.html|mark\.svg|sw\.js|LICENSE-UNICODE\.txt|assets\/[\w./-]+\.(?:js|css|svg|woff2|json|wasm))$/.test(path))])
  const mime: Record<string, string> = {
    '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.js': 'text/javascript',
  }
  const findings = new Set<string>()
  let receivedProbe = false
  let observedProbe = false
  const observations: Promise<void>[] = []
  const observed = new Set<string>()
  const server = createServer(async (req, res) => {
    const url = req.url!
    const parts = []
    for await (const part of req) parts.push(part)
    const body = Buffer.concat(parts).toString()
    if (url === '/control') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Control</title>')
    if (url === '/probe') {
      receivedProbe = req.headers['x-test-probe'] === 'test-header' && body === 'test-body'
      return res.writeHead(204).end()
    }
    if (leaked(JSON.stringify([req.headers, url, body]))) findings.add('receiver data')
    if (!allowed.has(url) || req.method !== 'GET' || body) {
      findings.add('unexpected server request')
      return res.writeHead(404).end()
    }
    observed.add(url)
    if (url === '/favicon.ico') return res.writeHead(204).end()
    const path = url === '/' ? '/index.html' : url
    try {
      const bytes = await readFile(join('dist', path))
      res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'text/plain' }).end(bytes)
    } catch { res.writeHead(404).end() }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Loopback server unavailable')
  const origin = 'http://127.0.0.1:' + address.port
  context.on('request', request => {
    observations.push((async () => {
      const url = new URL(request.url())
      const headers = await request.allHeaders()
      const body = request.postData() ?? ''
      if (url.href === origin + '/control') return
      if (url.href === origin + '/probe') {
        observedProbe = headers['x-test-probe'] === 'test-header' && body === 'test-body'
        return
      }
      if (leaked(JSON.stringify([url.href, headers, body]))) findings.add('browser data')
      if (url.origin !== origin || !allowed.has(url.pathname) || url.search || request.method() !== 'GET' || body) {
        findings.add('unexpected browser request')
      }
    })())
  })
  context.on('console', message => { if (leaked(message.text())) findings.add('console') })
  context.on('weberror', error => { if (leaked(String(error.error()))) findings.add('exception') })
  return {
    origin, observed,
    async verify() {
      await Promise.all(observations)
      expect(receivedProbe && observedProbe).toBe(true)
      expect([...findings]).toEqual([])
    },
    close() { server.close(); server.closeAllConnections() },
  }
}

async function inspectStorage(page: Page, allowedPrefs = false) {
  const state = await page.context().storageState({ indexedDB: true })
  expect(leaked(JSON.stringify(state))).toBe(false)
  expect(state.cookies.length).toBe(0)
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0)
  const records = state.origins.flatMap(origin => origin.localStorage)
  expect(records.map(r => r.name)).toEqual(allowedPrefs ? ['textuv.settings'] : [])
  if (allowedPrefs) expect(Object.keys(JSON.parse(records[0]!.value)).sort()).toEqual(['contrast', 'language', 'large', 'motion'])
  const clean = await page.evaluate(async needles => {
    const contains = (text: string) => needles.some(needle => text.includes(needle))
    if (sessionStorage.length || contains(JSON.stringify([location.href, history.state, window.name, document.referrer]))) return false
    for (const name of await caches.keys()) {
      if (!name.startsWith('textuv:') || contains(name)) return false
      const cache = await caches.open(name)
      for (const key of await cache.keys()) {
        const response = await cache.match(key)
        if (!response || contains(key.url) || contains(await response.text()) ||
            contains(JSON.stringify([Array.from(key.headers), Array.from(response.headers)]))) return false
      }
    }
    return true
  }, variants)
  expect(clean).toBe(true)
}

for (const serviceWorkers of ['allow', 'block'] as const) {
  test.describe('T09 · service workers ' + serviceWorkers, () => {
    test.use({ serviceWorkers })
    test('synthetic file, clipboard denial, inert markup, worker, comparison, cleanup and clear', async ({ context, page }) => {
      const receiver = await observe(context)
      try {
        const control = await context.newPage()
        await control.goto(receiver.origin + '/control')
        await control.evaluate(() => fetch('/probe', {
          method: 'POST', headers: { 'X-Test-Probe': 'test-header' }, body: 'test-body',
        }).then(response => response.status))
        await control.close()
        await receiver.verify()
        await page.addInitScript(() => {
          const events: string[] = []
          Object.defineProperty(window, 'testClipboardEvents', { value: events })
          Object.defineProperty(navigator, 'clipboard', { value: {
            readText: async () => { events.push('read'); throw new DOMException('Denied', 'NotAllowedError') },
            writeText: async () => { events.push('write') },
          } })
        })
        const clipboard = () => page.evaluate(() => Reflect.get(window, 'testClipboardEvents'))
        page.on('framenavigated', frame => { expect(leaked(frame.url())).toBe(false) })
        await page.goto(receiver.origin)
        const editor = page.locator('#editor')
        await expect(editor).toHaveValue('')
        await expect(page.locator('#offline')).toHaveAttribute('data-ready', String(serviceWorkers === 'allow'))
        expect(await page.evaluate(() => !!navigator.serviceWorker?.controller)).toBe(serviceWorkers === 'allow')
        await inspectStorage(page)
        await receiver.verify()
        const text = markers[0] + '\u200b[ZWSP] <img id="fake-media" src="/asset-canary"> https://example.invalid/'
        await page.locator('#file').setInputFiles({
          name: markers[1] + '.txt', mimeType: 'text/plain', buffer: Buffer.from(text),
        })
        await expect(editor).toHaveValue(text)
        await editor.focus()
        await editor.press('Home')
        await editor.press('ArrowRight')
        expect(await clipboard()).toEqual([])
        await page.locator('#paste').click()
        await expect(page.locator('#toast')).toContainText('Accesso agli appunti negato')
        await expect(editor).toHaveValue(text)
        expect(await editor.evaluate((input: HTMLTextAreaElement) => input.selectionStart)).toBe(1)
        await page.locator('#copy').click()
        expect(await clipboard()).toEqual(['read', 'write'])
        await page.locator('#uv').click()
        await page.locator('#projection').getByText('ZWSP', { exact: true }).first().click()
        await expect(page.locator('#fake-media')).toHaveCount(0)
        await page.locator('#compare').click()
        await page.locator('#editorB').fill(markers[2]! + 'x'.repeat(10_500))
        await expect(page.locator('#compare-exact strong')).toHaveText('Diversi')
        await expect(page.locator('#progress')).toBeHidden()
        await page.locator('#clean').click()
        await page.locator('#cleanRule-zwsp').check()
        await page.locator('#cleanPreview').click()
        await expect(page.locator('#cleanApply')).toBeEnabled()
        await expect(page.locator('#fake-media')).toHaveCount(0)
        await inspectStorage(page)
        await page.locator('#cleanApply').click()
        await page.locator('#clear').click()
        await page.locator('dialog .danger').click()
        await page.locator('#compare').click()
        for (const suffix of ['', 'B']) {
          await expect(page.locator('#editor' + suffix)).toHaveValue('')
          await expect(page.locator('#undo' + suffix)).toBeDisabled()
          await expect(page.locator('#restore' + suffix)).toBeDisabled()
        }
        await expect(page.locator('#rules')).toBeEmpty()
        await expect(page.locator('#results')).toBeEmpty()
        expect(await clipboard()).toEqual(['read', 'write'])
        await inspectStorage(page)
        await editor.fill(markers[0]!)
        await page.reload()
        await expect(editor).toHaveValue('')
        await inspectStorage(page)
        await page.goto(receiver.origin + '/control')
        await page.goBack()
        await expect(editor).toHaveValue('')
        await inspectStorage(page)
        await page.locator('#settings').click()
        await page.locator('dialog input').last().check()
        await page.locator('dialog .primary').click()
        await inspectStorage(page, true)
        expect([...receiver.observed].some(path => path.includes('/assets/worker-'))).toBe(true)
        await receiver.verify()
      } finally { receiver.close() }
    })
  })
}

test('T12 · composition commits once and clear rejects a late clipboard result', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      readText: () => new Promise(resolve => Reflect.set(window, 'finishRead', resolve)),
    } })
  })
  await page.goto('/')
  const editor = page.locator('#editor')
  await editor.focus()
  await editor.evaluate((input: HTMLTextAreaElement) => {
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    for (const candidate of ['に', '日本']) {
      input.value = candidate
      input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, inputType: 'insertCompositionText' }))
    }
  })
  await expect(page.locator('#undo')).toBeDisabled()
  await editor.evaluate(input => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '日本' })))
  await expect(editor).toHaveValue('日本')
  await page.locator('#undo').click()
  await expect(editor).toHaveValue('')
  await expect(page.locator('#undo')).toBeDisabled()
  await page.locator('#paste').click()
  await page.locator('#clear').click()
  await page.locator('dialog .danger').click()
  await page.evaluate(() => Reflect.get(window, 'finishRead')('late text'))
  await expect(editor).toHaveValue('')
  await expect(page.locator('#redo')).toBeDisabled()
  await expect(page.locator('#undo')).toBeDisabled()
})

test('T14 · keyboard inspection, focus recovery and one optional scan', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.locator('#editor')).toHaveValue('')
  await page.locator('#demo').press('Enter')
  await expect(page.locator('#uv')).toHaveAttribute('aria-pressed', 'false')
  await page.locator('#uv').press('Enter')
  await expect(page.locator('#projection')).toBeFocused()
  await expect(page.locator('#projection')).toHaveClass(/scan/)
  await page.locator('#c0').press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#c2')).toBeFocused()
  await expect(page.locator('#c2')).toHaveAccessibleName(/Indicatore ZWSP U\+200B/)
  await expect(page.locator('#inspector')).toContainText('ZERO WIDTH SPACE')
  await page.locator('.ci-close').press('Enter')
  await expect(page.locator('#c2')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#editor')).toBeFocused()
  await page.locator('#uv').press('Enter')
  await expect(page.locator('#projection')).not.toHaveClass(/scan/)
})

test.describe('T14 · narrow touch display', () => {
  test.use({ hasTouch: true, locale: 'fr-FR', viewport: { width: 320, height: 720 } })
  test('English fallback, reduced motion, marker names and reflow at 320 CSS pixels', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('#title')).toHaveText('Analyze text')
    await page.locator('#demo').tap()
    await page.locator('#uv').tap()
    const projection = page.locator('#projection')
    const animation = await projection.evaluate(el => getComputedStyle(el, '::after').animationName)
    expect.soft(animation).toBe('none')
    await projection.getByRole('button', { name: /Marker ZWSP U\+200B/ }).tap()
    await expect(page.locator('#inspector')).toBeVisible()
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await page.locator('#language').tap()
    await page.locator('#it').tap()
    await expect(page.locator('html')).toHaveAttribute('lang', 'it')
    await page.locator('#settings').tap()
    await page.locator('dialog input').first().check()
    await page.locator('dialog .primary').tap()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
})

test('T14 · automated WCAG checks on an empty editor and the Inspector', async ({ page }) => {
  const audit = async () => {
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    return result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))
  }
  await page.goto('/')
  await expect(page.locator('#editor')).toBeVisible()
  expect.soft(await audit()).toEqual([])
  await page.locator('#demo').click()
  await page.locator('#uv').click()
  await page.locator('#c2').click()
  await expect(page.locator('#inspector')).toBeVisible()
  expect(await audit()).toEqual([])
})
