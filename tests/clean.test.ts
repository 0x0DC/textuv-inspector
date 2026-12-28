import { describe, expect, it, vi } from 'vitest'
import { clean, MAX_EDITS, SPECIAL_SPACES } from '../src/core/clean'

describe('clean', () => {
  it('D50 removes only the chosen ZWSP and accounts for the separate file signature', () => {
    const body = 'co\u200bdice\r\n👩‍💻\rA\n'
    expect(clean(body, { bom: true })).toMatchObject({
      count: 0, canApply: false, text: body, beforeBytes: 28, afterBytes: 28,
    })
    expect(clean(body, { zwsp: true, only: [2], bom: true })).toMatchObject({
      text: 'codice\r\n👩‍💻\rA\n', beforeBytes: 28, afterBytes: 25,
      count: 1, skipped: 0, conflicts: [], canApply: true,
      edits: [{ start: 2, end: 3, before: '\u200b', after: '', rule: 'zwsp' }],
    })
  })

  it('T02 only replaces chosen special spaces, ignoring arbitrary requested code points', () => {
    const body = 'Hello\u00a0World\u2009abc\t\u202f!'
    expect(clean(body, { spaces: [0xa0, 0x61, 0x9] }).text).toBe('Hello World\u2009abc\t\u202f!')
    expect(clean(body, { spaces: true }).text).toBe('Hello World abc\t !')
    expect(clean(body, { spaces: [] }).canApply).toBe(false)
    const all = String.fromCodePoint(...SPECIAL_SPACES)
    expect(clean(all, { spaces: true }).text).toBe(' '.repeat(16))
  })

  it('T11 uses raw occurrence indexes, deduplicates choices and respects exclusions', () => {
    const body = '😀\u200bx\u00ady\u200b'
    const rules = { zwsp: true, shy: true }
    const plan = clean(body, { ...rules, only: [2, 2, 4, 6], exclude: [4] })
    expect(plan.text).toBe('😀x\u00ady')
    expect(plan.edits.map(edit => edit.start)).toEqual([2, 6])
    expect(plan.count).toBe(2)
    expect(clean(body, { ...rules, only: [] }).count).toBe(0)
    expect(clean(body, { ...rules, range: [3, 6] }).text).toBe('😀\u200bxy\u200b')
    expect(clean(body, { ...rules, range: [4, 4] }).count).toBe(0)
    expect(() => clean(body, { ...rules, range: [-1, 4] })).toThrow(RangeError)
  })

  it('combines disjoint edits without cascading replacements into other rules', () => {
    const body = 'a\u200b\u00ad\u00a0   \r\n\t \r \nZ  '
    const plan = clean(body, { zwsp: true, shy: true, spaces: true, trailing: true, eol: 'LF' })
    expect(plan.text).toBe('a \n\t\n\nZ')
    expect(plan.count).toBe(12)
    expect(plan.canApply).toBe(true)
    let restored = plan.text
    for (const edit of plan.edits) {
      restored = restored.slice(0, edit.start) + edit.before + restored.slice(edit.start + edit.after.length)
    }
    expect(restored).toBe(body)
  })

  it('keeps content outside a selection and never treats the selection end as a line end', () => {
    const body = 'a  b  \r\nc'
    expect(clean(body, { trailing: true, range: [0, 3] }).text).toEqual(body)
    expect(clean(body, { trailing: true, range: [5, 6] }).text).toEqual('a  b \r\nc')
    expect(clean(body, { eol: 'CR', range: [7, 9] }).text).toEqual(body)
    expect(clean(body, { eol: 'LF', range: [0, 7] }).text).toEqual(body)
    expect(clean(body, { eol: 'LF', range: [6, 8] }).text).toEqual('a  b  \nc')
  })

  it.each([['LF', '\n'], ['CRLF', '\r\n'], ['CR', '\r']] as const)(
    'normalizes each whole break to %s only on request', (eol, separator) => {
      const body = 'A\r\nB\rC\nD'
      const plan = clean(body, { eol })
      expect(plan.text).toBe(['A', 'B', 'C', 'D'].join(separator))
      expect(plan.count).toBe(2)
      expect(clean(plan.text, { eol }).canApply).toBe(false)
    },
  )

  it('preserves joiners, selectors, bidi controls, mixed scripts and the second BOM', () => {
    const body = '\ufeff👨‍👩‍👧‍👦\ufe0f\u200c\u2060\u2066aа\u2069\u202e\u202c\0\t'
    const plan = clean(body, { zwsp: true, shy: true, spaces: true, trailing: true, eol: 'LF' })
    expect(plan).toMatchObject({ text: body, count: 0, canApply: false })
    expect(clean('\u00a0\u0300', { spaces: true })).toMatchObject({ skipped: 1, canApply: false })
  })

  it('blocks new grapheme joins or collapsed line breaks and allows conflict resolution', () => {
    for (const body of ['\r\u200b\n', '🇮\u200b🇹', 'a\u00ad\u0301', '👩‍\u200b💻']) {
      const plan = clean(body, { zwsp: true, shy: true })
      expect(plan.conflicts).toEqual(plan.edits)
      expect(plan.count).toBe(1)
      expect(plan.canApply).toBe(false)
    }
    const options = { zwsp: true }
    const body = 'a\u200b\u0300b\u200bc'
    const plan = clean(body, options)
    expect(plan.conflicts).toEqual([plan.edits[0]])
    expect(clean(body, { ...options, exclude: [1] })).toMatchObject({ text: 'a\u200b\u0300bc', canApply: true })
  })

  it('fails closed without segmentation for non-ASCII text and rejects invalid UTF-16', () => {
    try {
      vi.stubGlobal('Intl', { Segmenter: undefined })
      expect(clean('a\u200bb', { zwsp: true })).toMatchObject({ skipped: 1, canApply: false })
      expect(clean('a \r\n', { trailing: true })).toMatchObject({ text: 'a\r\n', canApply: true })
    } finally {
      vi.unstubAllGlobals()
    }
    expect(() => clean('\ud800', { spaces: true })).toThrow(TypeError)
  })

  it('does not silently apply a prefix of an oversized plan', () => {
    const body = ' '.repeat(MAX_EDITS + 1)
    expect(clean(body, { trailing: true })).toMatchObject({
      text: body, canApply: false, limited: true, count: 0, edits: [],
    })
    expect(clean(body, { trailing: true, range: [0, 20] })).toMatchObject({
      text: body.slice(20), count: 20, canApply: true, limited: false,
    })
  })
})
