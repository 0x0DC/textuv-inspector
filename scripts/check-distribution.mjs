// Local review of the proposed source tree, npm inventory and static distribution.
// Diagnostics never print a matched value or an unrecognised file name.
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const mode = process.argv[2] ?? '--full'
if (process.argv.length > 3 || !['--full', '--source-only', '--inventory'].includes(mode)) {
  throw new Error('Use --source-only, --inventory or no option')
}

function requireCheck(ok, message) {
  if (!ok) {
    console.error('Distribution check failed. ' + message)
    process.exit(1)
  }
}
const json = file => JSON.parse(readFileSync(file, 'utf8'))
const project = json('package.json')
const lock = json('package-lock.json')
const root = lock.packages['']
requireCheck(lock.lockfileVersion === 3 && project.name === root.name &&
  project.version === root.version && project.license === 'MIT' && root.license === 'MIT' &&
  isDeepStrictEqual(project.devDependencies, root.devDependencies), 'Check manifest and lockfile root')
for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies']) {
  requireCheck(!project[key] && !root[key], 'Review the new runtime dependency group')
}

const table = [
  '| Package | Locked version | Declared license | Scope |',
  '| --- | --- | --- | --- |',
]
const dependencies = Object.entries(lock.packages).filter(([path]) => path)
const direct = Object.keys(project.devDependencies)
for (const name of direct) requireCheck(lock.packages['node_modules/' + name], 'Missing direct lock entry')
let installed = 0
for (const [path, dep] of dependencies) {
  // The current graph is flat. A nested graph requires a new inventory layout.
  requireCheck(/^node_modules\/(?:@[\w.-]+\/)?[\w.-]+$/.test(path) && !path.includes('..'),
    'Review a new package location')
  const name = path.slice('node_modules/'.length)
  const file = name.split('/').at(-1) + '-' + dep.version + '.tgz'
  requireCheck(dep.dev === true && !dep.link && /^[\d]+\.\d+\.\d+$/.test(dep.version) &&
    dep.resolved === 'https://registry.npmjs.org/' + name + '/-/' + file &&
    /^sha512-[A-Za-z0-9+/]{86}==$/.test(dep.integrity), 'Review development dependency source, version and integrity')
  requireCheck(['MIT', 'MPL-2.0', 'Apache-2.0', 'BSD-3-Clause', 'ISC'].includes(dep.license),
    'Review a new or missing license declaration')
  requireCheck(!dep.hasInstallScript || name === 'fsevents', 'Review the new install hook')
  const scope = direct.includes(name) ? 'Direct' : dep.optional ? 'Transitive, optional' : 'Transitive'
  table.push(`| \`${name}\` | ${dep.version} | ${dep.license} | ${scope} |`)
  if (mode !== '--full' || (dep.optional && !existsSync(path))) continue
  requireCheck(existsSync(path) && lstatSync(path).isDirectory(), 'Run npm ci --ignore-scripts first')
  const local = json(path + '/package.json')
  requireCheck(local.name === name && local.version === dep.version && local.license === dep.license &&
    readdirSync(path).some(entry => /^licen[cs]e(?:\..*)?$/i.test(entry) &&
      lstatSync(path + '/' + entry).isFile() && lstatSync(path + '/' + entry).size > 0),
    'Check installed package metadata and license against the lockfile')
  installed++
}

if (mode === '--inventory') {
  console.log(table.join('\n'))
  process.exit(0)
}

requireCheck(readFileSync('docs/dependencies.md', 'utf8').trimEnd().split('\n## Locked packages\n\n')[1] ===
  table.join('\n'), 'Review the current lock inventory with --inventory and update docs/dependencies.md')

const privateIndicators = [
  ['home or temporary path', /(?:\/(?:Users|home)\/[^/\s]+\/|[A-Za-z]:\\+Users\\+[^\\\s]+\\+|\/private\/var\/folders\/)/i],
  ['internal link', /https?:\/\/(?:[\w.-]+\.)?notion\.(?:com|so)\//i],
  ['personal contact', /\b[\w.%+-]{1,64}@[\w.-]{1,200}\.[a-z]{2,}\b/i],
  ['embedded credentials', /\bhttps?:\/\/[^/\s@:]+:[^/\s@]+@/i],
  ['private key', /-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----/],
  ['token', /\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{30,}|npm_[\w]{30,}|sk-[\w-]{25,})\b/],
]
const localDirs = new Set(['.git', 'node_modules', 'artifacts', 'test-results', 'playwright-report', 'dist'])
const topDirs = new Set(['src', 'scripts', 'data', 'docs', 'tests', 'public', '.github'])
const topFiles = /^(?:[A-Z_]+\.md|LICENSE|\.gitattributes|\.gitignore|index\.html|package(?:-lock)?\.json|tsconfig\.json|(?:vite|playwright)\.config\.ts)$/
const sourceFile = /\.(?:css|html|json|md|mjs|svg|ts|txt|ya?ml)$/
const media = /^docs\/media\/[\w.-]+\.(?:png|gif)$/
const output = /^dist\/(?:index\.html|sw\.js|mark\.svg|LICENSE(?:-UNICODE)?\.txt|assets\/[\w.-]+\.(?:js|css))$/
const fixtures = new Set(['tests/fixtures/d50.txt', ...json('data/unicode.lock.json').sources.map(entry => 'data/' + entry.file)])

function scan(dir = '') {
  let total = 0
  for (const entry of readdirSync(dir || '.', { withFileTypes: true })) {
    const file = dir ? dir + '/' + entry.name : entry.name
    if ((!dir && localDirs.has(file)) || entry.name === '.DS_Store') continue
    const built = dir === 'dist' || dir.startsWith('dist/')
    if (entry.isDirectory()) {
      requireCheck(dir ? /^[\w.-]+$/.test(entry.name) && !entry.name.startsWith('.') : topDirs.has(file),
        'Review an unrecognised directory in the candidate')
      total += scan(file)
      continue
    }
    const known = built ? output.test(file) : dir ?
      file === 'data/.gitattributes' || media.test(file) ||
        (!entry.name.startsWith('.') && sourceFile.test(file)) : topFiles.test(file)
    requireCheck(entry.isFile() && known, 'Review an unexpected file or symlink in the candidate')
    requireCheck(!file.endsWith('.txt') || built || fixtures.has(file), 'Review an unexpected text fixture')
    const body = readFileSync(file, 'utf8')
    for (const [label, pattern] of privateIndicators) {
      requireCheck(!pattern.test(file) && !pattern.test(body), 'Review ' + label + ' in ' + (dir.split('/')[0] || 'project root'))
    }
    if (file.startsWith('src/') && file.endsWith('.ts')) {
      for (const match of body.matchAll(/^\s*(?:import|export)\s+(?:[^\n'"]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)) {
        requireCheck(/^\.{1,2}\//.test(match[1]), 'Review a non-relative app import')
      }
    }
    if (built && file.endsWith('.js')) requireCheck(!body.includes('modulepreload'),
      'Review the injected module preload helper and attribution')
    total++
  }
  return total
}

const sources = scan()
console.log(`Reviewed ${sources} source files and ${dependencies.length} locked dev packages (${direct.length} direct).`)
if (mode === '--full') {
  requireCheck(existsSync('dist') && lstatSync('dist').isDirectory(), 'Run npm run build first')
  const outputs = scan('dist')
  for (const [original, copy] of [['LICENSE', 'LICENSE.txt'], ['data/LICENSE-UNICODE.txt', 'LICENSE-UNICODE.txt']]) {
    requireCheck(readFileSync(original).equals(readFileSync('dist/' + copy)), 'Distribution license mismatch')
  }
  requireCheck(existsSync('dist/index.html') && existsSync('dist/sw.js') &&
    readdirSync('dist/assets').some(file => file.endsWith('.js')), 'Incomplete build')
  console.log(`Verified metadata and license files for ${installed} installed packages and reviewed ${outputs} build files.`)
}
