# Offline use

Open the production app over HTTPS or from a local server such as http://127.0.0.1. Wait for the offline indicator to confirm readiness before disconnecting. Reopen the same directory URL or its index.html in the same browser profile. A new tab starts with an empty editor. Download a TXT if you need to keep your work.

If preparation fails, reconnect, check available browser storage and use Retry in Privacy. The browser may evict cached files. A separate copy of the production directory or an extracted release ZIP can run on a loopback server without external connectivity. Keep its file hierarchy intact. Opening index.html directly from the filesystem bypasses the required HTTP origin.

## Production build

1. Run **npm run build**. Vite emits relative assets. The offline script copies the Unicode license, hashes each included file and generates dist/sw.js. Run this step after any changes to the production files.
2. Serve the whole dist directory. **npm run preview** serves the local build on loopback. The development server skips service worker registration.
3. Use **npm run test:e2e -- tests/e2e/offline.spec.ts** to exercise fresh-tab offline use, cache loss, an incomplete installation and an interrupted update in a nested directory.

## Cache contents and updates

The cache name includes the exact registration scope and a SHA-256 digest of the worker logic and asset manifest. The manifest covers index.html, the icon, the Unicode license and supported assets emitted under assets/. This includes worker code and packaged data, languages and examples. The worker installs the files in a single batch with individual integrity checks. It only handles exact GET URLs in that list and the directory URL. It never uses editor text or filenames as cache keys.

The page registers a worker in its own directory. A controlled tab reports readiness only when the worker recognizes the running entry module and finds every expected response. The page checks again on visibility changes and page restoration. Retry requests a repair from the active worker or starts installation again.

A failed installation leaves the working release in place. A successful update waits until tabs using the previous release close. Activation retires only older caches for this scope. The worker never forces a reload. If storage is missing, a network fallback may load a known asset without adding it to the cache.

Page connections remain disabled by the production CSP. The service worker fetches its own fixed same-origin asset list. A production host that sets CSP response headers directly on sw.js must allow those same-origin requests. Availability depends on browser support, storage policy and the serving origin. Installing a standalone PWA is outside this version.
