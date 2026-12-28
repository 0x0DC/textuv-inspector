import { aliases, bits, properties } from './unicode-properties'
import { names } from './unicode-names'
import { joinedEmoji, emojiVariants, standardVariants } from './unicode-sequences'
import { checkPoint, interval } from './unicode-markers'

export { marker, type Marker } from './unicode-markers'
export { unicodeVersion } from './unicode-properties'

/** Property-only lookup for callers that do not need the English name. */
export function classify(cp: number) {
  checkPoint(cp)
  const [, category, script, bidi, extensions, flags] = properties[interval(properties, cp)]
  return {
    category, script, bidi,
    scriptExtensions: extensions ? extensions.split(' ') : [script],
    whiteSpace: !!(flags & bits.White_Space),
    bidiControl: !!(flags & bits.Bidi_Control),
    joinControl: !!(flags & bits.Join_Control),
    variationSelector: !!(flags & bits.Variation_Selector),
    defaultIgnorable: !!(flags & bits.Default_Ignorable_Code_Point),
  }
}

function officialName(cp: number): string {
  const row = names[interval(names, cp)]
  if (!row || cp > row[1]) return ''
  const [start, , value] = row
  if (value.includes('*')) return value.replace('*', cp.toString(16).toUpperCase().padStart(4, '0'))
  return value.split('|')[cp - start]
}

/** Names are always local. An unnamed point has an empty name and nameType 'none'. */
export function lookup(cp: number) {
  const properties = classify(cp)
  const official = officialName(cp)
  const alternatives = aliases[cp]?.map(a => ({ ...a })) ?? []
  const name = official || alternatives[0]?.name || ''
  const nameType = official ? 'official' as const : name ? 'alias' as const : 'none' as const
  return { ...properties, name, nameType, aliases: alternatives }
}

export type SequenceContext = 'emoji-zwj' | 'emoji-variation' | 'standardized-variation' | 'unverified' | null

/** Pass a complete grapheme from the full body, even when only a component is selected. */
export function sequenceContext(grapheme: string): SequenceContext {
  let relevant = false
  for (const point of grapheme) {
    const flags = properties[interval(properties, point.codePointAt(0)!)][5]
    if (flags & (bits.Join_Control | bits.Variation_Selector)) {
      relevant = true
      break
    }
  }
  if (!relevant) return null
  // Avoid allocating an unbounded array for a grapheme with many combining marks.
  if (grapheme.length > 64) return 'unverified'
  const key = Array.from(grapheme, point => point.codePointAt(0)!.toString(16)).join('-')
  if (joinedEmoji.has(key)) return 'emoji-zwj'
  if (emojiVariants.has(key)) return 'emoji-variation'
  if (standardVariants.has(key)) return 'standardized-variation'
  return 'unverified'
}
