import { createHash } from 'node:crypto'
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

// Keep the runtime self-contained so a new worker never imports an old dependency.
function startWorker(manifest, revision) {
  const scope = self.registration.scope
  const prefix = 'textuv:' + encodeURIComponent(scope) + ':'
  const name = prefix + revision
  const assets = new Map(manifest.map(([path, integrity]) => [new URL(path, scope).href, integrity]))
  const index = new URL('index.html', scope).href

  async function populate() {
    const cache = await caches.open(name)
    const requests = Array.from(assets, ([url, integrity]) => new Request(url, {
      integrity, cache: 'reload', mode: 'same-origin', credentials: 'omit',
      redirect: 'error', referrerPolicy: 'no-referrer',
    }))
    // One atomic batch. Missing files, redirects or version mismatches fail installation.
    await cache.addAll(requests)
  }

  async function complete() {
    if (!await caches.has(name)) return false
    const cache = await caches.open(name)
    const checks = Array.from(assets.keys(), async url => {
      const response = await cache.match(url, { ignoreVary: true })
      return response?.ok === true
    })
    return (await Promise.all(checks)).every(Boolean)
  }

  self.addEventListener('install', event => {
    event.waitUntil(populate().catch(async error => {
      await caches.delete(name)
      throw error
    }))
  })

  self.addEventListener('activate', event => {
    // Let the browser wait for old tabs to close before retiring their cache.
    event.waitUntil((async () => {
      await self.clients.claim()
      const keys = await caches.keys()
      await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== name)
        .map(key => caches.delete(key)))
    })())
  })

  self.addEventListener('fetch', event => {
    const request = event.request
    if (request.method !== 'GET') return
    const url = request.url === scope ? index : request.url
    if (!assets.has(url)) return
    // A network fallback after eviction must never populate the versioned cache.
    event.respondWith((async () => {
      const hit = await caches.match(url, { cacheName: name, ignoreVary: true }).catch(() => undefined)
      return hit ?? fetch(request)
    })())
  })

  self.addEventListener('message', event => {
    const port = event.ports[0]
    const data = event.data
    if (!port || data?.type !== 'textuv:offline') return
    event.waitUntil((async () => {
      try {
        // A tab loaded from another release must never claim this cache is its own.
        if (!assets.has(data.entry)) return port.postMessage(false)
        let ready = await complete()
        if (!ready && data.repair === true) {
          await populate()
          ready = await complete()
        }
        port.postMessage(ready)
      } catch {
        port.postMessage(false)
      }
    })())
  })
}

const dist = resolve(process.argv[2] ?? 'dist')
const files = await readdir(dist, { recursive: true, withFileTypes: true })
const paths = files.filter(file => file.isFile()).map(file =>
  join(file.parentPath, file.name).slice(dist.length + 1).replaceAll('\\', '/'))
if (!paths.includes('index.html') || !paths.some(path => /^assets\/.*\.js$/.test(path))) {
  throw new Error('Run the production build before generating the offline worker.')
}

await copyFile(new URL('../LICENSE', import.meta.url), join(dist, 'LICENSE.txt'))
await copyFile(new URL('../data/LICENSE-UNICODE.txt', import.meta.url), join(dist, 'LICENSE-UNICODE.txt'))
const included = paths.filter(path =>
  path === 'index.html' || path === 'mark.svg' ||
  /^assets\/[\w./-]+\.(?:js|mjs|css|svg|png|woff2|json|wasm)$/.test(path))
included.push('LICENSE-UNICODE.txt')
const manifest = await Promise.all(included.sort().map(async path => {
  const hash = createHash('sha256').update(await readFile(join(dist, path))).digest('base64')
  return [path, 'sha256-' + hash]
}))
const payload = JSON.stringify(manifest)
const runtime = startWorker.toString()
const revision = createHash('sha256').update(runtime).update(payload).digest('hex')
await writeFile(join(dist, 'sw.js'), '(' + runtime + ')(' + payload + ', "' + revision + '")\n')
console.log('Offline cache ' + revision.slice(0, 12) + ' · ' + manifest.length + ' static files')
