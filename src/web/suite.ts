import {modal} from './dialogs'
import {el, node} from './dom'
import {icon, type Glyph} from './icons'
import {t} from './language'
import './suite.css'

// Keep the directory in this build so opening it also works offline.
const products = [
  ['TextUV', 'cursor', 'Rivela ciò che si nasconde nel testo.', 'Reveal what’s hidden in text.'],
  ['TabUV', 'eye', 'Scopri con Iride cosa può vedere una pagina web.', 'Explore what a web page can see with Iride.'],
  ['LinkUV', 'link', 'Analizza gli indirizzi web.', 'Analyze web addresses.'],
  ['FileUV', 'file', 'Confronta estensione, tipo dichiarato e primi byte.', 'Compare extension, declared type and first bytes.'],
  ['PhotoUV', 'photo', 'Esamina e confronta i metadati JPEG.', 'Inspect and compare JPEG metadata.'],
] as const satisfies readonly [string, Glyph, string, string][]

export function showSuite() {
  const directory = node('div', 'suite')
  const others = node('ul')
  for (const [name, glyph, it, en] of products) {
    const current = name === 'TextUV'
    const row = node(current ? 'div' : 'li', name)
    const symbol = node('span', 'suite-icon')
    symbol.innerHTML = icon(glyph, 22)
    const copy = node('div')
    const title = node('strong', '', name)
    if (current) {
      title.append(node('small', '', t('In uso', 'In use')))
      copy.append(title)
    } else {
      const link = node('a')
      link.href = `https://0x0dc.github.io/${name.toLowerCase()}/`
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.referrerPolicy = 'no-referrer'
      link.setAttribute('aria-label', name + t(' · Apri in una nuova scheda', ' · Open in a new tab'))
      link.append(title)
      copy.append(link)
    }
    copy.append(node('span', '', t(it, en)))
    row.append(symbol, copy)
    if (current) directory.append(row)
    else others.append(row)
  }
  directory.append(node('h3', '', t('Altri strumenti', 'Other tools')), others)
  modal('UV Suite by Orbita DC', t(
    'Strumenti indipendenti, gratuiti e open source. I link aprono una nuova scheda. Il testo resta in TextUV.',
    'Free, independent, open-source tools. Links open in a new tab. Your text stays in TextUV.'
  ), [], directory)
  // Keep the close button within reach on short screens.
  const dialog = el('dialog')
  const close = el('button', dialog)
  close.setAttribute('aria-label', t('Chiudi', 'Close'))
  close.innerHTML = icon('close', 20)
  close.focus({preventScroll:true})
  dialog.scrollTop = 0
}
