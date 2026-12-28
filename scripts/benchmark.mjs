// Node 24, no browser or bundler. Redirect stdout to save the Markdown tables.
import { registerHooks } from 'node:module'
import { spawnSync } from 'node:child_process'
import { cpus, totalmem } from 'node:os'
import { fileURLToPath } from 'node:url'

const sizes = [1_000, 9_999, 10_000, 100_000, 1_000_000]
const samples = {
  ASCII: 'Two words and a number 42.\r\n',
  mixed: 'aкλ 漢字 مثال 文字 क\n',
  emoji: '👩‍💻🧑🏽‍🚀🇮🇹❤️\n',
  combining: 'e\u0301a\u0300\u0323o\u0308\n',
  line: 'abcdefgh12345678',
  controls: '\t\0\u200b\r\n\u00ad\u2066\u2069',
}
const edgeCases = [
  ['units', 128_000, 'a'], ['units+', 128_001, 'a'],
  ['bytes', 128_000, '漢'], ['bytes+', 128_001, '漢'],
]

function fixture(label, n) {
  const token = samples[label] ?? edgeCases.find(row => row[0] === label)[2]
  if (label === 'bytes+') return token.repeat(n - 1) + 'a'
  const points = [...token]
  return token.repeat(Math.floor(n / points.length)) + points.slice(0, n % points.length).join('')
}

async function trial(mode, label, n) {
  // Match the source tree's relative, extensionless TypeScript imports.
  registerHooks({
    resolve(specifier, context, next) {
      return next(/^\.\.?\/[\w/-]+$/.test(specifier) ? specifier + '.ts' : specifier, context)
    },
  })
  const text = fixture(label, n)
  const other = mode === 'compare' ? fixture(label, n - 1) + '~' : ''
  const bytes = Buffer.byteLength(text)
  const units = text.length
  const errors = []
  const times = []
  const rules = { zwsp: true, shy: true, spaces: true, trailing: true, eol: 'LF' }
  global.gc()
  const baseline = process.memoryUsage().rss
  const coldStart = performance.now()
  const fn = (await import('../src/core/' + mode + '.ts'))[mode]
  let limited = false
  function run(phase) {
    const start = performance.now()
    try {
      const result = mode === 'analyze' ? fn(text) :
        mode === 'compare' ? fn(text, other) : fn(text, rules)
      const elapsed = performance.now() - start
      if (mode === 'analyze' && (result.points !== n || result.bytes !== bytes)) throw Error('Analysis')
      if (mode === 'compare' && (result.exact || result.a.difference?.position !== n)) throw Error('Comparison')
      if (mode === 'clean') {
        limited = result.limited
        if (result.beforeBytes !== bytes || (limited && result.canApply)) throw Error('Preview')
      }
      return elapsed
    } catch (error) {
      errors.push(phase + ' ' + error.name)
      return null
    }
  }
  const cold = run('cold') === null ? null : performance.now() - coldStart
  for (let i = 1; i <= 3; i++) run('warmup ' + i)
  for (let i = 1; i <= 40 && times.length < 20; i++) {
    const duration = run('trial ' + i)
    if (duration !== null) times.push(duration)
  }
  const peak = process.resourceUsage().maxRSS / 1024
  const delta = Math.max(0, peak - baseline / 2 ** 20)
  times.sort((a, b) => a - b)
  return { bytes, units, cold, times, peak, delta, limited, errors }
}

function measure(mode, label, n) {
  const child = spawnSync(process.execPath, [
    '--expose-gc', fileURLToPath(import.meta.url), '--trial', mode, label, String(n),
  ], { encoding: 'utf8', timeout: 180_000 })
  if (child.status !== 0) {
    console.error(mode, label, n, child.stderr)
    process.exitCode = 1
    console.log('| ' + [label, n, '—', '—', '—', '—', '—', '—', '—', 0,
      'process failure ' + (child.signal || child.status)].join(' | ') + ' |')
    return
  }
  const { bytes, units, cold, times, peak, delta, limited, errors } = JSON.parse(child.stdout)
  const complete = times.length === 20
  if (!complete || errors.length) process.exitCode = 1
  const status = [limited ? 'preview limit' : 'complete', ...errors].join(', ')
  const row = [label, n, bytes, units, cold?.toFixed(2) ?? '—',
    complete ? ((times[9] + times[10]) / 2).toFixed(2) : '—',
    complete ? times[18].toFixed(2) : '—', peak.toFixed(1), delta.toFixed(1), times.length, status]
  console.log('| ' + row.join(' | ') + ' |')
}

function report() {
  console.log('# Preliminary engine benchmarks')
  console.log()
  console.log([new Date().toISOString(), 'Node ' + process.versions.node,
    'ICU ' + process.versions.icu, 'Unicode ' + process.versions.unicode + ' in ICU',
    process.platform + ' ' + process.arch, cpus()[0].model, Math.round(totalmem() / 2 ** 30) + ' GiB'].join(' · '))
  console.log()
  console.log('Each row runs in a fresh Node process with synthetic input. Cold time includes TypeScript module loading and first execution. It excludes process creation and fixture preparation. Each cold call precedes three warmups and twenty measured calls. Median averages ranks 10 and 11. The p95 is rank 19. All times are milliseconds. Errors appear in the status column. The runner retries up to 40 measured calls in total.')
  console.log()
  console.log('Peak RSS is the process high-water mark in MiB. Δ is its excess over resident memory after fixture preparation and one explicit garbage collection, before module loading. This includes runtime and startup costs. The UI, browser, worker transport, rendering and cancellation are outside these measurements.')
  console.log()
  console.log('Counts refer to the first body. The recurring samples cover ASCII lines, mixed scripts, emoji sequences, combining marks, an unbroken ASCII line and dense controls. The final token can end mid-grapheme to match the requested point count. Boundary probes use ASCII or three-byte Han characters with a final ASCII point in bytes+. Direct calls deliberately bypass the UI size checks. One million points is a stress case.')
  console.log()
  console.log('Reproduce the tables with `node scripts/benchmark.mjs` on Node 24.')
  for (const [mode, title] of [
    ['analyze', 'Full analysis'],
    ['compare', 'Comparison against a second body differing at the last point'],
    ['clean', 'Preview with all rules enabled and LF as the target'],
  ]) {
    console.log('\n## ' + title + '\n')
    if (mode === 'clean') console.log('Rows marked “preview limit” measure a refusal above 10,000 edits. No partial plan can be applied.\n')
    console.log('| Sample | Points | UTF-8 bytes | UTF-16 units | Cold | Median | p95 | Peak RSS | Δ | Valid | Status |')
    console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |')
    for (const n of sizes) for (const label of Object.keys(samples)) measure(mode, label, n)
    if (mode === 'analyze') for (const [label, n] of edgeCases) measure(mode, label, n)
  }
}

if (process.argv[2] === '--trial') {
  console.log(JSON.stringify(await trial(process.argv[3], process.argv[4], +process.argv[5])))
} else {
  report()
}
