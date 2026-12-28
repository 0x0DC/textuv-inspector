/** Explicit Zs allowlist excluding ordinary U+0020. */
export const SPECIAL_SPACES: readonly number[] = [
  0x00a0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005,
  0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x202f, 0x205f, 0x3000,
]
export const MAX_EDITS = 10_000
const endings = { LF: '\n', CR: '\r', CRLF: '\r\n' }

export interface CleanOptions {
  zwsp?: boolean
  shy?: boolean
  spaces?: boolean | readonly number[]
  trailing?: boolean
  eol?: keyof typeof endings
  /** Half-open range and occurrence offsets in raw UTF-16 units. */
  range?: readonly [number, number]
  only?: readonly number[]
  exclude?: readonly number[]
  /** Include the original signature in both byte totals. */
  bom?: boolean
}

export interface Edit {
  start: number
  end: number
  before: string
  after: string
  rule: 'zwsp' | 'shy' | 'spaces' | 'trailing' | 'eol'
}

export interface CleanPreview {
  text: string
  beforeBytes: number
  afterBytes: number
  count: number
  edits: Edit[]
  conflicts: Edit[]
  skipped: number
  limited: boolean
  canApply: boolean
}

// Keep a byte per UTF-16 unit at most. Segment objects are never retained.
function boundaries(text: string): (index: number) => boolean {
  if (!/[^\x00-\x7f]/.test(text)) {
    return index => !(text[index - 1] === '\r' && text[index] === '\n')
  }
  if (typeof Intl.Segmenter !== 'function') return () => false
  const starts = new Uint8Array(text.length + 1)
  starts[text.length] = 1
  for (const part of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)) {
    starts[part.index] = 1
  }
  return index => starts[index] === 1
}

/** Build a single preview on the unchanged body. The caller owns its revision. */
export function clean(text: string, options: CleanOptions = {}): CleanPreview {
  if (/[\ud800-\udfff]/u.test(text)) throw new TypeError('Invalid UTF-16')
  const encoder = new TextEncoder()
  const bytes = (body: string) => encoder.encode(body).length + (options.bom ? 3 : 0)
  const beforeBytes = bytes(text)
  const preview: CleanPreview = {
    text, beforeBytes, afterBytes: beforeBytes, count: 0, edits: [], conflicts: [],
    skipped: 0, limited: false, canApply: false,
  }
  const [from, to] = options.range ?? [0, text.length]
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > to || to > text.length) {
    throw new RangeError('Invalid selection')
  }
  const target = options.eol && endings[options.eol]
  const spaces = new Set(SPECIAL_SPACES.filter(cp =>
    options.spaces === true || (options.spaces && options.spaces.includes(cp))))
  if (from === to || !(target || options.zwsp || options.shy || options.trailing || spaces.size)) {
    return preview
  }
  const only = options.only && new Set(options.only)
  const excluded = new Set(options.exclude)
  let boundary: ReturnType<typeof boundaries> | undefined
  const offer = (start: number, end: number, rule: Edit['rule'], after = '') => {
    if (start < from || end > to || (only && !only.has(start)) || excluded.has(start)) return
    boundary ??= boundaries(text)
    if (!boundary(start) || !boundary(end)) {
      preview.skipped++
      return
    }
    if (preview.edits.length >= MAX_EDITS) {
      preview.limited = true
      return
    }
    preview.edits.push({ start, end, before: text.slice(start, end), after, rule })
  }

  // Rules consume disjoint source tokens. A replacement can never trigger a
  // second rule in the same pass, even if it creates a trailing ASCII space.
  for (let i = from; i < to && !preview.limited;) {
    const cp = text.charCodeAt(i)
    if (options.trailing && cp === 32) {
      let end = i + 1
      while (text.charCodeAt(end) === 32) end++
      if (end === text.length || text[end] === '\r' || text[end] === '\n') {
        for (let j = i; j < Math.min(to, end) && !preview.limited; j++) offer(j, j + 1, 'trailing')
      }
      i = end
    } else if (target && (cp === 13 || cp === 10)) {
      const end = i + (cp === 13 && text[i + 1] === '\n' ? 2 : 1)
      if (!(cp === 10 && text[i - 1] === '\r') && text.slice(i, end) !== target) {
        offer(i, end, 'eol', target)
      }
      i = end
    } else {
      if (options.zwsp && cp === 0x200b) offer(i, i + 1, 'zwsp')
      else if (options.shy && cp === 0xad) offer(i, i + 1, 'shy')
      else if (spaces.has(cp)) offer(i, i + 1, 'spaces', ' ')
      i++
    }
  }
  if (preview.limited) {
    preview.edits = []
    return preview
  }
  preview.count = preview.edits.length
  if (!preview.count) return preview

  let cursor = 0
  const parts: string[] = []
  for (const edit of preview.edits) {
    parts.push(text.slice(cursor, edit.start), edit.after)
    cursor = edit.end
  }
  parts.push(text.slice(cursor))
  const proposed = parts.join('')

  // Two previously separate graphemes can fuse across a deletion, including
  // CR + LF, flag components and emoji joined by a neighbouring ZWJ.
  const safe = boundaries(proposed)
  let shift = 0
  for (const edit of preview.edits) {
    const left = edit.start + shift
    if (!safe(left) || !safe(left + edit.after.length)) preview.conflicts.push(edit)
    shift += edit.after.length - edit.before.length
  }
  preview.text = proposed
  preview.afterBytes = bytes(proposed)
  preview.canApply = !preview.conflicts.length && text !== proposed
  return preview
}
