import { describe, expect, it, vi } from 'vitest'
import { compare } from '../src/core/compare'

describe('compare', () => {
  it('T03 compares exact bodies and NFC copies independently', () => {
    const result = compare('caff\u00e8', 'caffe\u0300')
    expect(result).toMatchObject({
      exact: false, bytesEqual: null, nfcEqual: true,
      a: {
        bytes: 6, graphemes: 5, codePoints: 5, nfcChanged: false,
        difference: { index: 4, position: 5, line: 1, column: 5, codePoint: 0xe8, grapheme: 'è' },
      },
      b: {
        bytes: 7, graphemes: 5, codePoints: 6, nfcChanged: true,
        difference: { index: 4, position: 5, codePoint: 0x65, grapheme: 'e\u0300', start: 4, end: 6 },
      },
    })
  })

  it('T04 keeps similar Latin and Cyrillic letters distinct', () => {
    const result = compare('a', '\u0430')
    expect(result).toMatchObject({ exact: false, nfcEqual: false })
    expect(result.a.difference?.codePoint).toBe(0x61)
    expect(result.b.difference?.codePoint).toBe(0x430)
  })

  it('T05 compares original bytes only when both originals are provided', () => {
    const body = new Uint8Array([0x61])
    const signed = new Uint8Array([0xef, 0xbb, 0xbf, 0x61])
    expect(compare('a', 'a', signed, body)).toMatchObject({ exact: true, bytesEqual: false })
    expect(compare('a', 'b', signed, signed.slice())).toMatchObject({ exact: false, bytesEqual: true })
    expect(compare('a', 'a', signed).bytesEqual).toBeNull()
    expect(compare('a', 'a', body, new Uint8Array([0x62])).bytesEqual).toBe(false)
    expect(compare('', '', new Uint8Array(), new Uint8Array()).bytesEqual).toBe(true)
    expect(compare('\ufeffa', 'a', signed, body).a.difference?.codePoint).toBe(0xfeff)
  })

  it('reports the complete emoji even when the changed point shares a high surrogate', () => {
    const result = compare('😀\r\n👩‍💻', '😀\r\n👩‍💼')
    expect(result.a).toMatchObject({
      graphemes: 3, codePoints: 6, lines: 2, eol: 'CRLF',
      difference: { index: 7, position: 6, line: 2, column: 1, codePoint: 0x1f4bb,
        start: 4, end: 9, grapheme: '👩‍💻' },
    })
    expect(result.b.difference?.grapheme).toBe('👩‍💼')
  })

  it('keeps the original ending and locates a difference inside CRLF', () => {
    const result = compare('x\r\ny', 'x\ry')
    expect(result.a).toMatchObject({
      lines: 2, graphemes: 3, codePoints: 4, eol: 'CRLF',
      difference: { index: 2, position: 3, codePoint: 10, line: 1, column: 2, grapheme: '\r\n' },
    })
    expect(result.b).toMatchObject({ eol: 'CR', difference: { line: 2, column: 1 } })
    expect(compare('a\nb', 'a\r\nb')).toMatchObject({
      exact: false, nfcEqual: false, a: { eol: 'LF' }, b: { eol: 'CRLF' },
    })
  })

  it('distinguishes empty text, EOF and a final empty line', () => {
    expect(compare('', '').a).toEqual({
      lines: 0, eol: null, bytes: 0, graphemes: 0, codePoints: 0, difference: null, nfcChanged: false,
    })
    const prefix = 'a\r\nb\rc\n'
    expect(compare(prefix, prefix + '\0').a).toMatchObject({
      lines: 4, eol: 'mixed',
      difference: { codePoint: null, index: 7, position: 8, line: 4, column: 1, start: 7, end: 7 },
    })
    expect(compare('e\u0301', 'e\u0301x').a.difference?.column).toBe(2)
    expect(compare('', '\0').b.difference?.codePoint).toBe(0)
  })

  it('handles a long common prefix without building a retained array of tokens', () => {
    const prefix = 'a\r\n'.repeat(100_000)
    expect(compare(prefix, prefix + 'x').b.difference).toMatchObject({
      line: 100_001, column: 1, index: 300_000, position: 300_001,
    })
  })

  it('retains the available data if segmentation or normalization is unavailable', () => {
    const original = String.prototype.normalize
    try {
      vi.stubGlobal('Intl', { Segmenter: undefined })
      Object.defineProperty(String.prototype, 'normalize', { value: undefined })
      const result = compare('😀a', '😀b')
      expect(result.nfcEqual).toBeNull()
      expect(result.a).toMatchObject({
        graphemes: null, nfcChanged: null, codePoints: 2,
        difference: { index: 2, column: 2, position: 2, grapheme: 'a' },
      })
    } finally {
      vi.unstubAllGlobals()
      Object.defineProperty(String.prototype, 'normalize', { value: original })
    }
  })

  it('refuses lossy UTF-8 counts', () => {
    expect(() => compare('\ud800', 'a')).toThrow(TypeError)
    expect(() => compare('b', '\udfff')).toThrow(TypeError)
  })
})
