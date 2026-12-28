export interface Difference {
  /** Zero-based UTF-16 offset of the differing point in the unmodified body. */
  index: number
  /** One-based code point ordinal, including CR and LF separately. */
  position: number
  line: number
  column: number
  codePoint: number | null
  /** The containing grapheme and its half-open UTF-16 range, empty at EOF. */
  grapheme: string
  start: number
  end: number
}

export interface Side {
  bytes: number
  codePoints: number
  graphemes: number | null
  lines: number
  eol: 'LF' | 'CR' | 'CRLF' | 'mixed' | null
  nfcChanged: boolean | null
  difference: Difference | null
}

export interface Comparison {
  exact: boolean
  bytesEqual: boolean | null
  nfcEqual: boolean | null
  a: Side
  b: Side
}

function firstDifference(a: string, b: string): number {
  if (a === b) return -1
  let index = 0
  while (index < a.length && index < b.length) {
    const cp = a.codePointAt(index)!
    if (cp !== b.codePointAt(index)) break
    index += cp > 0xffff ? 2 : 1
  }
  return index
}

function describe(body: string, index: number, normalized: string | null): Side {
  const difference: Difference | null = index < 0 ? null : {
    index, position: 1, line: 1, column: 1, codePoint: body.codePointAt(index) ?? null,
    grapheme: '', start: index, end: index,
  }
  let eol: Side['eol'] = null
  let breaks = 0
  let pairs = 0
  let points = 0
  let ascii = true
  let column = 1
  for (let i = 0; i < body.length;) {
    const cp = body.codePointAt(i)!
    const pair = cp === 13 && body.charCodeAt(i + 1) === 10
    const next = i + (pair || cp > 0xffff ? 2 : 1)
    if (cp > 127) ascii = false
    if (difference && index >= i && index < next) {
      difference.position = points + 1 + (index - i)
      difference.line = breaks + 1
      difference.column = column
      difference.start = i
      difference.end = next
      difference.grapheme = body.slice(i, next)
    }
    if (cp === 13 || cp === 10) {
      const ending = pair ? 'CRLF' : cp === 13 ? 'CR' : 'LF'
      eol = eol === null || eol === ending ? ending : 'mixed'
      breaks++
      column = 1
    } else {
      column++
    }
    if (pair) pairs++
    points += pair ? 2 : 1
    i = next
  }
  if (difference && index === body.length) {
    difference.position = points + 1
    difference.line = breaks + 1
    difference.column = column
  }

  // For ASCII the only multi-point grapheme is CRLF.
  let graphemes: number | null = null
  if (typeof Intl.Segmenter === 'function') {
    graphemes = points - pairs
    if (!ascii) {
      graphemes = 0
      column = 1
      for (const part of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(body)) {
        const end = part.index + part.segment.length
        if (difference && index >= part.index && index < end) {
          difference.grapheme = part.segment
          difference.start = part.index
          difference.end = end
          difference.column = column
        }
        graphemes++
        column = part.segment[0] === '\r' || part.segment[0] === '\n' ? 1 : column + 1
      }
      if (difference && index === body.length) difference.column = column
    }
  }
  return {
    bytes: ascii ? body.length : new TextEncoder().encode(body).length,
    codePoints: points, graphemes, lines: body.length ? breaks + 1 : 0, eol,
    nfcChanged: normalized === null ? null : normalized !== body, difference,
  }
}

/** Original bytes are compared independently of the two current bodies. */
export function compare(
  a: string, b: string, originalA?: Uint8Array | null, originalB?: Uint8Array | null,
): Comparison {
  if (/[\ud800-\udfff]/u.test(a) || /[\ud800-\udfff]/u.test(b)) throw new TypeError('Invalid UTF-16')
  const index = firstDifference(a, b)
  const na = a.normalize?.('NFC') ?? null
  const nb = index < 0 ? na : b.normalize?.('NFC') ?? null
  const sideA = describe(a, index, na)
  return {
    exact: index < 0,
    bytesEqual: originalA && originalB
      ? originalA.length === originalB.length && originalA.every((byte, i) => byte === originalB[i])
      : null,
    nfcEqual: na === null || nb === null ? null : na === nb,
    a: sideA,
    b: index < 0 ? { ...sideA } : describe(b, index, nb),
  }
}
