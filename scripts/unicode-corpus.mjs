// Exercise native APIs separately from the bundled property/name tables.
// Only Unicode's pinned fixtures enter the test process or the blank test page.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { createHash } from 'node:crypto'

const { values } = parseArgs({options: {
  browser: { type: 'string' },
  locale: { type: 'string', default: 'en' },
  strict: { type: 'boolean', default: false },
}})
const lock = JSON.parse(readFileSync(new URL('../data/unicode.lock.json', import.meta.url), 'utf8'))
function read(name) {
  const file = lock.version + '/' + name + '.txt'
  const pin = lock.sources.find(item => item.file === file)
  const bytes = readFileSync(new URL('../data/' + file, import.meta.url))
  if (createHash('sha256').update(bytes).digest('hex') !== pin.sha256) throw new Error('Unverified fixture ' + file)
  return bytes.toString('utf8')
}
const fixtures = {
  locale: values.locale,
  nfc: read('NormalizationTest'),
  assigned: read('UnicodeData'),
  grapheme: read('auxiliary/GraphemeBreakTest'),
  word: read('auxiliary/WordBreakTest'),
}

// This function must also run by itself inside an isolated Playwright context.
function measure({locale, nfc, assigned, grapheme, word}) {
  function summary() {
    return {checked: 0, differences: 0, firstDifferences: []}
  }
  function record(stats, id, agrees) {
    stats.checked++
    if (agrees) return
    stats.differences++
    if (stats.firstDifferences.length < 10) stats.firstDifferences.push(id)
  }
  function normalization() {
    if (typeof String.prototype.normalize !== 'function') return null
    const cases = summary()
    const identity = summary()
    const listed = new Set()
    let part1 = false
    const sequence = field => String.fromCodePoint(...field.split(/\s+/).map(item => Number.parseInt(item, 16)))
    for (const [index, raw] of nfc.split('\n').entries()) {
      const row = raw.split('#', 1)[0].trim()
      if (!row) continue
      if (row.startsWith('@')) {
        part1 = row === '@Part1'
        continue
      }
      const fields = row.split(';').slice(0, 5).map(sequence)
      if (part1) listed.add(fields[0].codePointAt(0))
      const results = fields.map(value => value.normalize('NFC'))
      record(cases, index + 1, results.every((result, i) => result === fields[i < 3 ? 1 : 3]))
    }
    // NormalizationTest also requires NFC identity outside Part 1.
    let first
    for (const raw of assigned.split('\n')) {
      if (!raw) continue
      const [hex, name, category] = raw.split(';', 3)
      if (category === 'Cs') continue
      const last = Number.parseInt(hex, 16)
      if (name.endsWith(', First>')) {
        first = last
        continue
      }
      for (let cp = first ?? last; cp <= last; cp++) {
        if (listed.has(cp)) continue
        const scalar = String.fromCodePoint(cp)
        record(identity, cp, scalar === scalar.normalize('NFC'))
      }
      first = undefined
    }
    return {cases, identity}
  }
  function boundaries(test, granularity) {
    if (typeof Intl.Segmenter !== 'function') return null
    const segmenter = new Intl.Segmenter(locale, {granularity})
    const stats = { ...summary(), resolvedLocale: segmenter.resolvedOptions().locale }
    for (const [index, raw] of test.split('\n').entries()) {
      const row = raw.split('#', 1)[0].trim()
      if (!row) continue
      const expected = []
      let text = ''
      for (const token of row.split(/\s+/)) {
        if (token === '÷') expected.push(text.length)
        else if (token !== '×') text += String.fromCodePoint(Number.parseInt(token, 16))
      }
      const actual = Array.from(segmenter.segment(text), item => item.index)
      actual.push(text.length)
      record(stats, index + 1, actual.length === expected.length && actual.every((offset, i) => offset === expected[i]))
    }
    return stats
  }
  return { nfc: normalization(), grapheme: boundaries(grapheme, 'grapheme'), word: boundaries(word, 'word') }
}

let environment
let result
if (values.browser) {
  if (!['chrome', 'chromium', 'webkit', 'firefox'].includes(values.browser)) throw new Error('Unknown browser engine')
  const playwright = await import('@playwright/test')
  // macOS Firefox can consult profile metadata outside the Playwright userDataDir.
  const home = values.browser === 'firefox' && process.platform === 'darwin'
    ? mkdtempSync(join(tmpdir(), 'textuv-firefox-')) : null
  let browser
  try {
    browser = values.browser === 'chrome'
      ? await playwright.chromium.launch({channel: 'chrome'})
      : await playwright[values.browser].launch(home ? {env: {...process.env, CFFIXED_USER_HOME: home}} : {})
    const page = await browser.newPage({offline: true, locale: values.locale})
    environment = {browser: values.browser, version: browser.version()}
    result = await page.evaluate(measure, fixtures)
  } finally {
    await browser?.close()
    if (home) {
      // macOS adds delete protection to fresh Library and Downloads directories.
      // Only clear ACLs inside our own disposable home. Never follow symlinks.
      execFileSync('/bin/chmod', ['-RPN', home])
      rmSync(home, {recursive: true, force: true, maxRetries: 3})
    }
  }
} else {
  environment = {node: process.version, icu: process.versions.icu, unicode: process.versions.unicode}
  result = measure(fixtures)
}
const reports = [result.nfc?.cases, result.nfc?.identity, result.grapheme, result.word]
const complete = reports.every(report => report && report.checked > 0)
const matches = complete && reports.every(report => report.differences === 0)
console.log(JSON.stringify({version: lock.version, locale: values.locale, environment, complete, matches, ...result}, null, 2))
if (!complete || values.strict && !matches) process.exitCode = 1
