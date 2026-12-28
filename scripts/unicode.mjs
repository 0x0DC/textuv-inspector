// Local, deterministic generator. See docs/unicode.md for the update procedure.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const version = '18.0.0'
const revision = 2
const mode = process.argv[2] ?? '--generate'
if (!['--check', '--lock', '--generate'].includes(mode)) throw new Error('Expected --check, --generate or --lock')
const root = new URL('../', import.meta.url)
const path = name => fileURLToPath(new URL(name, root))
const source = {}
const sources = []
const files = [
  'ReadMe.txt', 'UnicodeData.txt', 'NameAliases.txt', 'PropertyValueAliases.txt',
  'Scripts.txt', 'ScriptExtensions.txt', 'PropList.txt', 'DerivedCoreProperties.txt',
  'extracted/DerivedBidiClass.txt', 'extracted/DerivedName.txt', 'NormalizationTest.txt',
  'auxiliary/GraphemeBreakTest.txt', 'auxiliary/WordBreakTest.txt',
  'StandardizedVariants.txt', 'emoji/emoji-variation-sequences.txt',
  'emoji/emoji-zwj-sequences.txt', 'emoji/emoji-test.txt',
]
for (const file of [...files, 'LICENSE-UNICODE.txt']) {
  const license = file === 'LICENSE-UNICODE.txt'
  const local = license ? file : version + '/' + file
  const emoji = ['emoji/emoji-zwj-sequences.txt', 'emoji/emoji-test.txt'].includes(file)
  const url = license ? 'https://www.unicode.org/license.txt' :
    'https://www.unicode.org/Public/' + version + '/' + (emoji ? '' : 'ucd/') + file
  const bytes = readFileSync(path('data/' + local))
  source[file] = bytes.toString('utf8')
  const expected = emoji ? '# Version: ' + version.replace(/\.0$/, '') + '\n' : version
  if (!license && file !== 'UnicodeData.txt' && !source[file].slice(0, 2048).includes(expected)) {
    throw new Error('Unexpected version in ' + file)
  }
  sources.push({file: local, url, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')})
}
function output(file, value, write) {
  if (write) writeFileSync(path(file), value)
  else if (readFileSync(path(file), 'utf8').replaceAll('\r\n', '\n') !== value) throw new Error('Unexpected changes in ' + file + '. Review the data and generator before updating.')
}
output('data/unicode.lock.json', JSON.stringify({ version, revision, sources }, null, 2) + '\n', mode === '--lock')

function* rows(file, defaults = false) {
  for (const raw of source[file + '.txt'].split('\n')) {
    if (defaults && !raw.startsWith('# @missing:')) continue
    const text = (defaults ? raw.slice(11) : raw.split('#', 1)[0]).trim()
    if (text) yield text.split(';').map(value => value.trim())
  }
}
function range(field) {
  const [first, last = first] = field.split('..')
  return [Number.parseInt(first, 16), Number.parseInt(last, 16)]
}
function assign(values, field, value) {
  if (!value) throw new Error('Missing property at ' + field)
  const [start, end] = range(field)
  values.fill(value, start, end + 1)
}

const size = 0x110000
const category = Array(size).fill('Cn')
const script = Array(size).fill('Unknown')
const extensions = Array(size).fill('')
const bidi = Array(size).fill('')
const aliases = {}
const scriptCodes = {}
const classes = {}
for (const [type, short, long] of rows('PropertyValueAliases')) {
  if (type === 'sc') scriptCodes[short] = long
  if (type === 'bc') classes[long] = short
}
for (const [field, alias, type] of rows('NameAliases')) {
  const cp = Number.parseInt(field, 16)
  ;(aliases[cp] ??= []).push({name: alias, type})
}
let first
for (const [field, name, cat] of rows('UnicodeData')) {
  const cp = Number.parseInt(field, 16)
  if (name.endsWith(', First>')) first = cp
  else if (name.endsWith(', Last>')) {
    if (first === undefined || cp <= first) throw new Error('Bad UnicodeData range ' + field)
    category.fill(cat, first, cp + 1)
    first = undefined
  } else category[cp] = cat
}
if (first !== undefined) throw new Error('Unclosed UnicodeData range')
for (const [field, value] of rows('Scripts')) assign(script, field, value)
for (const [field, list] of rows('ScriptExtensions')) {
  const names = list.split(/\s+/).map(code => scriptCodes[code])
  if (names.includes(undefined)) throw new Error('Unknown script ' + list)
  assign(extensions, field, names.join(' '))
}
for (const [field, value] of rows('extracted/DerivedBidiClass', true)) assign(bidi, field, classes[value])
for (const [field, value] of rows('extracted/DerivedBidiClass')) assign(bidi, field, value)
const flags = new Uint8Array(size)
const bits = { White_Space: 1, Bidi_Control: 2, Join_Control: 4, Variation_Selector: 8, Default_Ignorable_Code_Point: 16 }
for (const file of ['PropList', 'DerivedCoreProperties']) {
  for (const [field, prop] of rows(file)) {
    if (!Object.hasOwn(bits, prop)) continue
    const [start, end] = range(field)
    for (let cp = start; cp <= end; cp++) flags[cp] |= bits[prop]
  }
}

const properties = []
for (let cp = 0; cp < size; cp++) {
  if (!bidi[cp]) throw new Error('Missing bidi class at ' + cp)
  if (category[cp] !== category[cp-1] || script[cp] !== script[cp-1] ||
      extensions[cp] !== extensions[cp-1] || bidi[cp] !== bidi[cp-1] || flags[cp] !== flags[cp-1]) {
    properties.push([cp, category[cp], script[cp], bidi[cp], extensions[cp], flags[cp]])
  }
}
const names = []
let named = 0
for (const [field, name] of rows('extracted/DerivedName')) {
  const [start, end] = range(field)
  const prev = names.at(-1)
  if (prev && prev[1] >= start) throw new Error('Unordered name at ' + field)
  if (name.includes('|') || (end > start && !name.includes('*'))) throw new Error('Unknown name format ' + field)
  if (prev && prev[1] + 1 === start && start - prev[0] < 64 && !prev[2].includes('*') && !name.includes('*')) {
    prev[1] = end
    prev[2] += '|' + name
  } else names.push([start, end, name])
  named += end - start + 1
}
const header = '// Generated with scripts/unicode.mjs from Unicode ' + version + '. See data/LICENSE-UNICODE.txt\n'
const table = values => '[\n' + values.map(value => JSON.stringify(value)).join(',\n') + '\n]\n'
// Keep invisible characters out of source code. Only synthetic sequence keys are stored.
function sequences(file) {
  const keys = new Set()
  for (const [field] of rows(file)) {
    keys.add(field.split(/\s+/).map(item => Number.parseInt(item, 16).toString(16)).join('-'))
  }
  return 'new Set(' + table([...keys].sort()).trim() + ')\n'
}
output('src/core/unicode-sequences.ts', header +
  'export const joinedEmoji = ' + sequences('emoji/emoji-zwj-sequences') +
  'export const emojiVariants = ' + sequences('emoji/emoji-variation-sequences') +
  'export const standardVariants = ' + sequences('StandardizedVariants'), mode !== '--check')
output('src/core/unicode-properties.ts', header +
  'export const unicodeVersion = ' + JSON.stringify(version) + '\n' +
  'export const bits = ' + JSON.stringify(bits) + '\n' +
  'export const properties: [number, string, string, string, string, number][] = ' + table(properties) +
  'export const aliases: Record<number, {name:string, type:string}[]> = ' + JSON.stringify(aliases) + '\n', mode !== '--check')
output('src/core/unicode-names.ts', header +
  'export const names: [number, number, string][] = ' + table(names), mode !== '--check')
console.log('Unicode ' + version + ' / ' + sources.length + ' files / ' + properties.length + ' property runs / ' + named + ' names')
