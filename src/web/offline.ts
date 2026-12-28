let stop: (() => void) | undefined

/** Call again after a failed check to request a fresh installation or repair. */
export function initOffline(callback: (ready: boolean) => void): void {
  const retry = !!stop
  stop?.()
  if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) {
    callback(false)
    return
  }

  const workers = navigator.serviceWorker
  const scope = new URL('./', document.baseURI)
  const script = new URL('sw.js', scope)
  let running = true
  let port: MessagePort | undefined
  let previous: boolean | undefined
  let timer: number

  function report(ready: boolean) {
    if (!running) return
    clearTimeout(timer)
    port?.close()
    if (previous !== ready) {
      previous = ready
      callback(ready)
    }
  }

  function check(repair = false) {
    if (!running) return
    clearTimeout(timer)
    timer = window.setTimeout(() => report(false), 15_000)
    port?.close()
    const active = workers.controller
    if (active?.scriptURL !== script.href) return
    const channel = new MessageChannel()
    port = channel.port1
    port.onmessage = event => {
      if (port === channel.port1 && active === workers.controller) report(event.data === true)
    }
    try {
      active.postMessage({ type: 'textuv:offline', entry: import.meta.url, repair }, [channel.port2])
    } catch {
      report(false)
    }
  }

  function refresh() { check() }
  function onVisible() { if (document.visibilityState === 'visible') refresh() }
  workers.addEventListener('controllerchange', refresh)
  window.addEventListener('pageshow', refresh)
  document.addEventListener('visibilitychange', onVisible)
  stop = () => {
    running = false
    clearTimeout(timer)
    port?.close()
    workers.removeEventListener('controllerchange', refresh)
    window.removeEventListener('pageshow', refresh)
    document.removeEventListener('visibilitychange', onVisible)
  }

  // An existing controller can answer offline even if checking for an update fails.
  check(retry)
  void workers.register(script.href, { scope: scope.href, updateViaCache: 'none' })
    .then(registration => {
      const installing = registration.installing
      if (!installing) return
      installing.addEventListener('statechange', () => {
        if (installing.state === 'redundant' && workers.controller?.scriptURL !== script.href) {
          report(false)
        }
      })
    })
    .catch(() => {
      if (workers.controller?.scriptURL !== script.href) report(false)
    })
}
