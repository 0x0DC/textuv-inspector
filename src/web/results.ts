import type { Comparison, Side } from '../core/compare'
import { SPECIAL_SPACES, type CleanOptions, type CleanPreview, type Edit } from '../core/clean'
import type { TextDocument } from '../core/document'
import { interval, marker } from '../core/unicode-markers'
import { properties } from '../core/unicode-properties'
import { node, el, codeOf } from './dom'
import { t, count } from './language'
import './results.css'
import {maxUnits} from './process'

function button(label: string, id = '', cls = 'outline') {
  const b = node('button', cls, label)
  b.type = 'button'
  if (id) b.id = id
  return b
}

function token(value: string) {
  if (value === '\r\n') return 'CRLF'
  if (value === ' ') return 'SP'
  if (!value) return t('Rimuovi', 'Remove')
  const cp = value.codePointAt(0)!
  return value.length === (cp > 0xffff ? 2 : 1) ? marker(cp)?.label ?? value : value
}

function script(cp: number) {
  const name = properties[interval(properties, cp)][2]
  const labels: Record<string, string> = {
    Latin: t('Latino', 'Latin'), Cyrillic: t('Cirillico', 'Cyrillic'),
    Greek: t('Greco', 'Greek'), Common: t('Comune', 'Common'),
    Inherited: t('Ereditato', 'Inherited'), Arabic: t('Arabo', 'Arabic'),
  }
  return labels[name] ?? name.replaceAll('_', ' ')
}

function verdict(id: string, title: string, same: boolean | null, note = '') {
  const box = node('div', 'verdict')
  box.id = 'compare-' + id
  const label = same === null ? t('Non disponibile', 'Unavailable') :
    same ? t('Uguali', 'Equal') : t('Diversi', 'Different')
  box.append(node('span', '', title), node('strong', same ? 'match' : '', label))
  if (note) box.append(node('small', '', note))
  return box
}

function surroundings(text: string, start: number, end: number) {
  const before = node('bdi', 'neighbors')
  const after = node('bdi', 'neighbors')
  if (typeof Intl.Segmenter === 'function') {
    const parts = new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)
    if (typeof parts.containing === 'function') {
      for (let i = 0; i < 4; i++) {
        const left = parts.containing(start - 1)
        const right = parts.containing(end)
        if (left) start = left.index
        if (right) end += right.segment.length
        if (left) before.prepend(left.segment === ' ' ? ' ' : token(left.segment))
        if (right) after.append(right.segment === ' ' ? ' ' : token(right.segment))
        if (!left && !right) break
      }
    }
  }
  return { before, after }
}

function showSide(side: Side, doc: TextDocument, label: 'A' | 'B') {
  const d = side.difference!
  const card = node('article', 'difference')
  const head = node('div', 'result-head')
  const jump = button(t('Vai a ', 'Go to ') + label, 'goTo' + label)
  jump.onclick = () => {
    const editor = el<HTMLTextAreaElement>(label === 'A' ? '#editor' : '#editorB')
    editor.focus()
    editor.setSelectionRange(doc.viewIndex(d.start), doc.viewIndex(d.end))
  }
  const glyph = node('bdi', 'glyph', d.codePoint === null ? t('Fine del testo', 'End of text') : token(d.grapheme))
  const excerpt = node('span', 'excerpt')
  const { before, after } = surroundings(doc.text, d.start, d.end)
  excerpt.append(before, glyph, after)
  head.append(node('b', '', label), excerpt, jump)
  card.append(head)
  if (d.codePoint !== null) {
    card.append(node('p', 'cp', codeOf(d.codePoint) + ' · ' + script(d.codePoint)))
    if (d.grapheme.length > (d.codePoint > 0xffff ? 2 : 1)) {
      card.append(node('p', 'sequence', Array.from(d.grapheme, ch => codeOf(ch.codePointAt(0)!)).join('  ')))
    }
  }
  card.append(node('p', 'result-meta', [
    t('Punto ', 'Point ') + count(d.position), t('Riga ', 'Line ') + count(d.line),
    t('Colonna ', 'Column ') + count(d.column),
  ].join(' · ')))
  return card
}

export function renderComparison(root: HTMLElement, result: Comparison, a: TextDocument, b: TextDocument) {
  const { exact, nfcEqual, bytesEqual } = result
  const states = node('div', 'verdicts')
  const changed = [result.a.nfcChanged && 'A', result.b.nfcChanged && 'B'].filter(Boolean).join(' + ')
  const note = nfcEqual === null ? '' : changed ?
    t('NFC cambierebbe ', 'NFC would change ') + changed :
    t('Entrambi già in NFC', 'Both already in NFC')
  states.append(verdict('exact', t('Testi attuali', 'Current texts'), exact,
    t('Punti di codice', 'Code points') + ' · A ' + count(result.a.codePoints) + ' · B ' + count(result.b.codePoints)),
    verdict('nfc', t('Dopo NFC', 'After NFC'), nfcEqual, note))
  if (bytesEqual !== null) {
    const modified = [a.canRestore && 'A', b.canRestore && 'B'].filter(Boolean).join(' + ')
    states.append(verdict('bytes', t('Byte dei file originali', 'Original file bytes'), bytesEqual,
      modified ? t('Copie modificate · ', 'Edited copies · ') + modified : t('Firma inclusa', 'Including signature')))
  }
  root.replaceChildren(states)
  if (!exact) {
    const diff = node('div', 'differences')
    diff.append(showSide(result.a, a, 'A'), showSide(result.b, b, 'B'))
    root.append(node('h2', '', t('Prima differenza', 'First difference')))
    if (nfcEqual && (changed === 'A' || changed === 'B')) {
      const d = (changed === 'A' ? result.a : result.b).difference!
      if (/[\u0300\u0301]/.test(d.grapheme)) {
        root.append(node('p', '', t('Al punto ', 'At position ') + count(d.position) +
          ' in ' + changed + t(' l’accento è separato. Dopo NFC i testi coincidono.',
            ' the accent is separate. The texts match after NFC.')))
      }
    }
    root.append(diff)
    if (result.a.graphemes === null) root.append(node('p', 'result-meta',
      t('Grafemi non disponibili. Colonne per punto di codice.', 'Graphemes unavailable. Columns count code points.')))
  }
}

function select(id: string, label: string, choices: [string, string][]) {
  const menu = node('select')
  menu.id = id
  menu.setAttribute('aria-label', label)
  for (const [value, text] of choices) {
    const option = node('option', '', text)
    option.value = value
    menu.append(option)
  }
  return menu
}

function checkbox(label: string, id: string) {
  const input = node('input')
  input.type = 'checkbox'
  input.id = id
  const row = node('label')
  row.append(input, node('span', '', label))
  return { row, input }
}

function selectedRange(doc: TextDocument, editor: HTMLTextAreaElement): [number, number] {
  return [doc.rawIndex(editor.selectionStart), doc.rawIndex(editor.selectionEnd)]
}

const pageSize = 12

export function setupClean(
  root: HTMLElement, doc: TextDocument,
  run: (options: CleanOptions, callback: (plan: CleanPreview) => void) => void,
  apply: (plan: CleanPreview) => void,
) {
  const active = new AbortController()
  const { signal } = active
  const editor = el<HTMLTextAreaElement>('#editor')
  const scope = select('cleanScope', t('Ambito', 'Scope'), [
    ['all', t('Tutto il testo A', 'All of text A')], ['selection', t('Selezione in A', 'Selection in A')],
  ])
  const head = node('div', 'result-head')
  head.append(node('h2', '', t('Regole di pulizia', 'Cleanup rules')), scope)
  const fields = node('div', 'clean-fields')
  function rule(key: Edit['rule'], title: string, menu?: HTMLSelectElement) {
    const field = node('div', 'clean-field')
    const { row, input } = checkbox(title, 'cleanRule-' + key)
    field.append(row)
    if (menu) {
      menu.disabled = true
      input.onchange = () => { menu.disabled = !input.checked }
      field.append(menu)
    }
    fields.append(field)
    return input
  }
  const spacesMenu = select('cleanSpaces', t('Spazi da convertire', 'Spaces to convert'), [
    ['all', t('Tutti gli speciali', 'All special spaces')],
    ...SPECIAL_SPACES.map(cp => [String(cp), codeOf(cp) + ' · ' + token(String.fromCodePoint(cp))] as [string, string]),
  ])
  const endings = select('cleanEnding', t('Nuovo fine riga', 'New line ending'), [
    ['LF', 'LF'], ['CRLF', 'CRLF'], ['CR', 'CR'],
  ])
  const zwsp = rule('zwsp', t('Rimuovi ZWSP', 'Remove ZWSP'))
  const shy = rule('shy', t('Rimuovi SHY', 'Remove SHY'))
  const spaces = rule('spaces', t('Converti in spazio comune', 'Convert to ordinary space'), spacesMenu)
  const trailing = rule('trailing', t('Rimuovi spazi ASCII finali', 'Trim trailing ASCII spaces'))
  const eol = rule('eol', t('Uniforma fine riga', 'Unify line endings'), endings)
  const preview = button(t('Anteprima', 'Preview'), 'cleanPreview')
  const confirm = button(t('Applica', 'Apply'), 'cleanApply', 'primary')
  const actions = node('div', 'clean-actions')
  const status = node('p', 'clean-status')
  status.id = 'cleanStatus'
  status.setAttribute('role', 'status')
  actions.append(preview, confirm, status)
  const list = node('div', 'edit-list')
  const output = node('details', 'clean-output')
  const after = node('pre')
  after.dir = 'auto'
  output.append(node('summary', '', t('Testo dopo le modifiche', 'Text after changes')), after)
  root.replaceChildren(head, fields, node('p', 'result-meta',
    t('Le modifiche possono cambiare gli a capo, la sillabazione e la formattazione.',
      'Changes may affect wrapping, hyphenation and formatting.')), actions, list, output)
  // The editor survives mode changes. Drop its listeners and the captured
  // preview when a refresh or Clear All removes these controls.
  const removal = new MutationObserver(() => {
    if (!root.contains(confirm)) {
      active.abort()
      removal.disconnect()
    }
  })
  removal.observe(root, { childList: true })

  let request = 0
  let revision = doc.revision
  let range = selectedRange(doc, editor)
  let current: CleanPreview | null = null
  let candidates: Edit[] = []
  let page = 0
  const excluded = new Set<number>()
  const selection = () => scope.value === 'selection'
  const stale = () => {
    const [start, end] = selectedRange(doc, editor)
    return doc.revision !== revision || (selection() && (start !== range[0] || end !== range[1]))
  }
  function invalidate() {
    request++
    current = null
    confirm.disabled = true
    excluded.clear()
    candidates = []
    list.replaceChildren()
    range = selectedRange(doc, editor)
    output.hidden = true
    after.textContent = ''
    const missing = selection() && range[0] === range[1]
    preview.disabled = missing || !doc.text || ![zwsp, shy, spaces, trailing, eol].some(input => input.checked)
    status.textContent = missing ? t('Seleziona un intervallo nel testo A.', 'Select a range in text A.') : ''
  }

  function displayPage() {
    const visible = candidates.slice(page * pageSize, (page + 1) * pageSize)
    list.replaceChildren()
    if (!visible.length) return
    const tools = node('div', 'edit-tools')
    const all = button(t('Tutte', 'All'), 'cleanAll')
    const none = button(t('Nessuna', 'None'), 'cleanNone')
    all.onclick = () => { excluded.clear(); calculate(false) }
    none.onclick = () => {
      for (const edit of candidates) excluded.add(edit.start)
      calculate(false)
    }
    tools.append(node('strong', '', t('Occorrenze', 'Occurrences')), all, none)
    if (candidates.length > pageSize) {
      const prev = button(t('Precedente', 'Previous'), 'cleanPrevious')
      const next = button(t('Successiva', 'Next'), 'cleanNext')
      prev.disabled = page === 0
      next.disabled = (page + 1) * pageSize >= candidates.length
      prev.onclick = () => { page--; displayPage(); el(page ? '#cleanPrevious' : '#cleanNext', list).focus() }
      next.onclick = () => {
        page++
        displayPage()
        el((page + 1) * pageSize < candidates.length ? '#cleanNext' : '#cleanPrevious', list).focus()
      }
      tools.append(prev, node('span', '', (page + 1) + ' / ' + Math.ceil(candidates.length / pageSize)), next)
    }
    list.append(tools)
    const grid = node('div', 'edit-grid')
    for (const edit of visible) {
      const { row, input } = checkbox(token(edit.before) + ' → ' + token(edit.after), 'edit-' + edit.start)
      input.checked = !excluded.has(edit.start)
      input.onchange = () => {
        if (input.checked) excluded.delete(edit.start)
        else excluded.add(edit.start)
        calculate(false)
      }
      const offset = node('small', '', 'UTF-16 +' + count(edit.start))
      const context = node('bdi', 'edit-context')
      const left = doc.text.slice(Math.max(0, edit.start - 14), edit.start).replace(/^[\udc00-\udfff]/u, '')
      const right = doc.text.slice(edit.end, edit.end + 14).replace(/[\ud800-\udbff]$/u, '')
      context.append(node('bdi', '', left), node('mark', '', token(edit.before)), node('bdi', '', right))
      row.append(offset, context)
      grid.append(row)
    }
    list.append(grid)
    updateRows()
  }

  function updateRows() {
    const conflicts = new Set(current?.conflicts.map(edit => edit.start))
    for (const input of list.querySelectorAll<HTMLInputElement>('input')) {
      const offset = Number(input.id.slice(5))
      input.checked = !excluded.has(offset)
      input.parentElement!.classList.toggle('conflict', conflicts.has(offset))
      input.parentElement!.querySelector('small')!.textContent =
        (conflicts.has(offset) ? t('Conflitto · ', 'Conflict · ') : '') + 'UTF-16 +' + count(offset)
    }
  }

  function calculate(reset: boolean) {
    if (reset) invalidate()
    if (preview.disabled) return
    if (!reset && stale()) { invalidate(); return }
    const job = ++request
    revision = doc.revision
    confirm.disabled = true
    current = null
    output.hidden = true
    status.textContent = t('Calcolo in corso…', 'Calculating…')
    const options: CleanOptions = {
      zwsp: zwsp.checked, shy: shy.checked, trailing: trailing.checked, bom: doc.bom,
      spaces: !spaces.checked ? false : spacesMenu.value === 'all' ? true : [Number(spacesMenu.value)],
      eol: eol.checked ? endings.value as CleanOptions['eol'] : undefined,
      range: selection() ? range : undefined, exclude: Array.from(excluded),
    }
    run(options, plan => {
      if (signal.aborted || job !== request || !root.contains(confirm)) return
      if (stale()) { invalidate(); return }
      current = plan
      if (reset) { candidates = plan.edits; page = 0; displayPage() }
      else updateRows()
      if (plan.limited) {
        status.textContent = t('Oltre 10.000 modifiche. Scegli un intervallo più breve.',
          'Over 10,000 changes. Select a smaller range.')
        return
      }
      const summary = [
        count(plan.count) + (plan.count===1 ? t(' modifica', ' change') : t(' modifiche', ' changes')),
        count(plan.beforeBytes) + ' → ' + count(plan.afterBytes) + t(' byte', ' bytes'),
      ]
      if (doc.bom) summary.push(t('Firma inclusa', 'Including signature'))
      if (plan.skipped) summary.push(count(plan.skipped) + t(' escluse per proteggere i grafemi', ' skipped to protect graphemes'))
      if (plan.conflicts.length) summary.push(t('Deseleziona i conflitti', 'Deselect conflicts') + ' (' + count(plan.conflicts.length) + ')')
      status.textContent = summary.join(' · ')
      confirm.disabled = !plan.canApply || plan.text.length>maxUnits
      if(plan.text.length>maxUnits) status.textContent+=t(' · Risultato oltre il limite. Riduci la selezione.',' · Result over limit. Reduce the selection.')
      output.hidden = !plan.count
      after.textContent = plan.text
    })
  }
  fields.onchange = invalidate
  scope.onchange = invalidate
  preview.onclick = () => calculate(true)
  confirm.onclick = () => {
    if (!current?.canApply || stale() || signal.aborted) { invalidate(); return }
    const plan = current
    invalidate()
    apply(plan)
  }
  for (const event of ['select', 'selectionchange', 'keyup', 'pointerup']) {
    editor.addEventListener(event, () => {
      if (selection() && stale() && root.contains(confirm)) invalidate()
    }, { signal })
  }
  invalidate()
}
