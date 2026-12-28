import { cluster, type Analysis } from '../core/analyze'
import type { TextDocument } from '../core/document'
import { lookup, marker, sequenceContext, unicodeVersion, type Marker } from '../core/unicode'
import { codeOf, hex, node } from './dom'
import { icon } from './icons'
import { t } from './language'
import './inspector.css'

const range = (start: number, length: number) => '[' + start + ', ' + (start + length) + ')'
const width = (cp: number) => cp > 0xffff ? 2 : 1

/** Count complete code points. Even the LF component of CRLF belongs to the preceding line. */
function coordinates(text: string, offset: number, selected: number) {
  let frequency = 0, line = 1, lineStart = 0, position = 1, absolute = 1, bytes = 0
  let valid = true
  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i)!
    if (cp === selected) frequency++
    if (cp >= 0xd800 && cp <= 0xdfff) valid = false
    i += width(cp)
    if (i > offset) continue
    bytes += cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4
    absolute++
    position++
    if (cp === 10 || (cp === 13 && text.charCodeAt(i) !== 10)) {
      line++
      lineStart = i
      position = 1
    }
  }
  return {line, lineStart, position, absolute, frequency, bytes, valid}
}

function explanation(cp: number, mark: Marker | null, info: ReturnType<typeof lookup>, grapheme: string) {
  if (grapheme === '\r\n') return t('CR e LF insieme formano una sola interruzione di riga.', 'CR and LF together form one line break.')
  if (mark?.kind === 'bidi') return t('Influisce sull’ordine di lettura. Controlla la sequenza logica prima di modificare il testo.', 'Affects reading order. Check the logical sequence before editing.')
  if (info.variationSelector) return t('Chiede una variante del segno precedente.', 'Requests a variant of the preceding character.')
  switch (cp) {
    case 0x200b: return t('Permette di andare a capo senza aggiungere spazio. Può cambiare una ricerca. Pulisci può rimuoverlo.', 'Allows a line break without adding space. It can affect a search. Clean can remove it.')
    case 0x200c: return t('Impedisce l’unione di segni in alcune scritture. Conservalo durante la pulizia.', 'Prevents joining in some scripts. Preserve it during cleanup.')
    case 0x200d: return t('Può unire lettere o componenti di un’emoji. Conservalo durante la pulizia.', 'Can join letters or emoji components. Preserve it during cleanup.')
    case 0xad: return t('Indica un possibile punto di sillabazione. Pulisci può rimuoverlo.', 'Marks an optional hyphenation point. Clean can remove it.')
    case 0xfeff: return t('Questo carattere appartiene al testo. Può impedire un’interruzione di riga.', 'This character belongs to the text. It can prevent a line break.')
    case 0x2060: return t('Evita un’interruzione di riga fra i segni adiacenti.', 'Prevents a line break between adjacent characters.')
    case 0xa0:
    case 0x202f:
    case 0x2007: return t('Tiene unito il testo a cavallo dello spazio. Convertirlo in spazio comune può cambiare l’impaginazione.', 'Keeps text together across the space. Converting it to a regular space can change line wrapping.')
    case 0x20: return t('Spazio comune fra parole. Una sequenza di spazi può apparire come uno solo.', 'Ordinary word separator. Adjacent spaces can appear as one.')
    case 9: return t('Avanza alla tabulazione successiva. La larghezza dipende dall’editor.', 'Advances to the next tab stop. Its width depends on the editor.')
    case 10:
    case 13: return t('Interruzione di riga. Pulisci permette di uniformare i fine riga.', 'Line break. Clean can standardize line endings.')
    case 0: return t('Alcuni programmi interpretano NUL come fine del testo.', 'Some programs treat NUL as the end of the text.')
  }
  if (mark?.kind === 'space') return t('Spazio tipografico. Pulisci permette di convertirlo in spazio comune.', 'Typographic space. Clean can convert it to an ordinary space.')
  if (mark?.kind === 'control') return t('Controllo che può cambiare la resa del testo secondo il programma.', 'A control that applications may display or process differently.')
  if (mark?.kind === 'hidden') return t('Può passare inosservato. Verifica il contesto prima di modificarlo.', 'Can be hard to see. Check the surrounding text before editing.')
  switch (info.category[0]) {
    case 'L': return t('Lettera', 'Letter')
    case 'M': return t('Segno combinante. Può modificare la resa della base.', 'Combining mark. It can change the appearance of a base character.')
    case 'N': return t('Numero', 'Number')
    case 'P': return t('Punteggiatura', 'Punctuation')
    case 'S': return t('Simbolo', 'Symbol')
  }
  if (info.category === 'Cs') return t('Surrogato isolato. Correggilo prima di esportare.', 'Isolated surrogate. Correct it before exporting.')
  if (info.category === 'Co') return t('Uso privato. Il significato dipende dall’applicazione.', 'Private use. The meaning depends on the application.')
  return t('Punto di codice senza assegnazione.', 'Unassigned code point.')
}

function addRow(list: HTMLElement, label: string, value: string) {
  list.append(node('dt', '', label), node('dd', '', value))
}

function components(root: HTMLElement, grapheme: string, start: number, offset: number, choose: (next: number) => void) {
  const offsets: number[] = []
  let current = 0
  for (let i = 0; i < grapheme.length;) {
    if (start + i === offset) current = offsets.length
    offsets.push(i)
    i += width(grapheme.codePointAt(i)!)
  }
  const group = node('div', 'ci-components')
  const heading = t('Componenti in ordine logico', 'Components in logical order')
  group.setAttribute('role', 'group')
  group.setAttribute('aria-label', heading)
  root.append(node('p', 'ci-caption', heading), group)
  // Page through even a pathological cluster without constructing a node per mark.
  const pageSize = 12
  const from = Math.floor(current / pageSize) * pageSize
  const to = Math.min(offsets.length, from + pageSize)
  const add = (i: number, label: string, selected = false) => {
    const button = node('button', '', label)
    button.type = 'button'
    if (selected) button.setAttribute('aria-current', 'true')
    button.onclick = () => {
      choose(start + offsets[i])
      root.querySelector<HTMLButtonElement>('.ci-components [aria-current]')?.focus({preventScroll: true})
    }
    group.append(button)
  }
  if (from) add(from - 1, t('Precedenti', 'Earlier'))
  for (let i = from; i < to; i++) {
    const cp = grapheme.codePointAt(offsets[i])!
    add(i, (i + 1) + ' · ' + (marker(cp)?.label ?? codeOf(cp)), i === current)
  }
  if (to < offsets.length) add(to, t('Altri', 'More'))
}

export function inspect(root: HTMLElement, doc: TextDocument, data: Analysis, offset: number,
                        choose: (nextOffset: number) => void, close: () => void) {
  const text = doc.text
  root.replaceChildren()
  if (!Number.isInteger(offset) || offset < 0 || offset >= text.length) return
  if (offset > 0 && text.codePointAt(offset - 1)! > 0xffff) offset--
  const cp = text.codePointAt(offset)!
  const mark = marker(cp), info = lookup(cp)
  const index = cluster(data.starts, offset)
  const start = data.starts[index]
  const grapheme = text.slice(start, data.starts[index + 1])
  const multiple = grapheme.length > width(cp)
  const loc = coordinates(text, offset, cp)
  const point = String.fromCodePoint(cp)
  const validPoint = info.category !== 'Cs'
  const octets = validPoint ? new TextEncoder().encode(point) : null
  const heading = node('div', 'ci-heading')
  const dismiss = node('button', 'ci-close')
  dismiss.type = 'button'
  dismiss.innerHTML = icon('close')
  dismiss.setAttribute('aria-label', t('Chiudi Inspector', 'Close Inspector'))
  dismiss.onclick = close
  heading.append(node('h2', '', 'Character Inspector'), dismiss)

  const identity = node('div', 'ci-id')
  const glyph = node('bdi', 'ci-glyph', grapheme === '\r\n' ? 'CRLF' : multiple ? grapheme : mark?.label ?? grapheme)
  glyph.dir = 'auto'
  if (mark) glyph.dataset.kind = mark.kind
  const name = node('div', 'ci-name')
  const official = node('strong', '', info.name || t('Senza nome ufficiale', 'No official name'))
  if (info.name) official.lang = 'en'
  name.append(node('code', '', codeOf(cp)), official)
  if (info.nameType === 'alias') name.append(node('small', '', t('Alias Unicode', 'Unicode alias')))
  identity.append(glyph, name)
  const content = node('section', 'ci-content')
  content.append(identity, node('p', 'ci-function', explanation(cp, mark, info, grapheme)))
  const context = sequenceContext(grapheme)
  if (context) {
    const message = {
      'emoji-zwj': t('Sequenza emoji ZWJ riconosciuta.', 'Recognized ZWJ emoji sequence.'),
      'emoji-variation': t('Variante emoji registrata.', 'Registered emoji variation.'),
      'standardized-variation': t('Variante standardizzata.', 'Standardized variation.'),
      unverified: t('Contesto da verificare. La copertura delle sequenze è parziale.', 'Check the context. Sequence coverage is partial.'),
    }[context]
    content.append(node('p', 'ci-context', message))
  }
  if (multiple) components(content, grapheme, start, offset, choose)

  const positions = node('dl', 'ci-data')
  addRow(positions, t('Riga', 'Line'), String(loc.line))
  addRow(positions, t('Posizione nella riga', 'Code point in line'), String(loc.position))
  addRow(positions, t('Colonna in grafemi', 'Grapheme column'), data.graphemes === null
    ? t('Non disponibile', 'Unavailable') : String(1 + index - cluster(data.starts, loc.lineStart)))
  const original = !doc.canRestore && doc.hasFile
  const source = original ? t('file', 'file') : t('esportazione', 'export')
  const byteStart = loc.bytes + (doc.bom ? 3 : 0)
  addRow(positions, t('Byte UTF-8', 'UTF-8 bytes') + ' · ' + source,
    loc.valid && octets ? range(byteStart, octets.length) : t('Non disponibili', 'Unavailable'))
  content.append(positions)
  if (doc.bom) content.append(node('p', 'ci-caption', t('Offset inclusi i 3 byte della firma.', 'Offsets include the 3-byte signature.')))

  const details = node('details', 'ci-details')
  const more = node('dl', 'ci-data')
  addRow(more, t('Categoria', 'Category'), info.category)
  addRow(more, t('Scrittura', 'Script'), info.script)
  if (info.scriptExtensions.join() !== info.script) addRow(more, t('Scritture condivise', 'Shared scripts'), info.scriptExtensions.join(', '))
  addRow(more, t('Classe bidi', 'Bidi class'), info.bidi)
  addRow(more, t('Occorrenze nel testo', 'Occurrences in text'), String(loc.frequency))
  addRow(more, t('Posizione nel testo', 'Code point in text'), String(loc.absolute))
  addRow(more, t('UTF-16 nel corpo', 'UTF-16 in body'), range(offset, point.length))
  const units = point.split('').map(c => hex(c.charCodeAt(0)))
  addRow(more, 'UTF-16 · hex', units.join(' '))
  addRow(more, 'UTF-8 · hex', octets ? Array.from(octets, byte => byte.toString(16).toUpperCase().padStart(2, '0')).join(' ') : '—')
  addRow(more, 'JavaScript', units.map(unit => '\\u' + unit).join(''))
  if (validPoint) addRow(more, 'Unicode', '\\u{' + hex(cp) + '}')
  if (info.aliases.length) addRow(more, 'Alias', info.aliases.map(alias => alias.name).join(' · '))
  details.append(node('summary', '', t('Dettagli tecnici', 'Technical details')), more,
    node('p', 'ci-caption', t('Posizioni da 1. Offset da 0 con estremo finale escluso.', 'Positions start at 1. Offsets start at 0 and exclude the end.')),
    node('p', 'ci-caption', 'UCD ' + unicodeVersion + ' · ' + t('Grafemi del browser', 'Browser graphemes')))
  content.append(details)
  root.append(heading, content)
  root.scrollTop = 0
}
