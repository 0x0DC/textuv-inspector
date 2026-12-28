import { aliases, bits, properties } from './unicode-properties'

export interface Marker {
  readonly label: string
  readonly kind: 'hidden' | 'space' | 'control' | 'bidi'
}

export function checkPoint(cp: number) {
  // The inspector must still classify isolated UTF-16 surrogates.
  if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) throw new RangeError('Expected a Unicode code point')
}

// Find the final interval starting at or before cp. A gap before row 0 yields -1.
export function interval(rows: readonly (readonly [number, ...unknown[]])[], cp: number): number {
  let lo = 0
  let hi = rows.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (rows[mid][0] <= cp) lo = mid + 1
    else hi = mid
  }
  return lo - 1
}

const labels: Record<number, string> = {
  0x09: 'TAB', 0x1680: 'OGHAM', 0x2000: 'ENQ', 0x2001: 'EMQ',
  0x2002: 'EN', 0x2003: 'EM', 0x2004: '3/EM', 0x2005: '4/EM', 0x2006: '6/EM',
  0x2007: 'FIG', 0x2008: 'PUNC', 0x2009: 'THIN', 0x200a: 'HAIR',
  0x2028: 'LS', 0x2029: 'PS', 0x2061: 'FA', 0x2062: 'IT', 0x2063: 'IS', 0x2064: 'IP',
  0x2800: 'BRAILLE', 0x3000: 'IDEO',
}
const space: Marker = { label: 'SP', kind: 'space' }

function badge(cp: number, kind: Marker['kind']): Marker {
  const label = labels[cp] ?? aliases[cp]?.find(a => a.type === 'abbreviation')?.name
  return { label: label ?? 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), kind }
}

/** Detect candidates only. A marker says nothing about intent or safe deletion. */
export function marker(cp: number): Marker | null {
  checkPoint(cp)
  if (cp === 0x20) return space
  if (cp > 0x20 && cp < 0x7f) return null
  const row = properties[interval(properties, cp)]
  const category = row[1]
  const flags = row[5]
  if (flags & bits.Bidi_Control) return badge(cp, 'bidi')
  if (category === 'Cc' || category === 'Zl' || category === 'Zp') return badge(cp, 'control')
  if (category === 'Zs') return badge(cp, 'space')
  if (category === 'Cf' || cp === 0x2800 ||
      flags & (bits.Default_Ignorable_Code_Point | bits.Variation_Selector | bits.Join_Control)) {
    return badge(cp, 'hidden')
  }
  return null
}
