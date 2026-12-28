import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classify, lookup, marker, sequenceContext, unicodeVersion } from '../src/core/unicode'

describe('UV labels', () => {
  it('finds the diagnostic points without changing the 28-byte sample', () => {
    const body = 'co\u200Bdice\r\n\u{1F469}\u200D\u{1F4BB}\rA\n'
    const bytes = new TextEncoder().encode('\uFEFF' + body)
    const points = Array.from(body, char => char.codePointAt(0)!)
    expect(bytes.length).toBe(28)
    expect([...bytes.slice(5, 8)]).toEqual([0xe2, 0x80, 0x8b])
    expect(lookup(points[2])).toMatchObject({name: 'ZERO WIDTH SPACE', category: 'Cf', bidi: 'BN', whiteSpace: false})
    expect(points.map(point => marker(point)?.label).filter(Boolean)).toEqual(['ZWSP', 'CR', 'LF', 'ZWJ', 'CR', 'LF'])
    expect(lookup(points[10])).toMatchObject({name: 'ZERO WIDTH JOINER', joinControl: true})
    expect(points.slice(9, 12).map(cp => lookup(cp).name)).toEqual(['WOMAN', 'ZERO WIDTH JOINER', 'PERSONAL COMPUTER'])
  })

  it('keeps spaces, controls and directional controls distinct', () => {
    for (const [cp, label] of [[0x20, 'SP'], [0xa0, 'NBSP'], [0x2009, 'THIN'], [0x202f, 'NNBSP']] as const) {
      expect(marker(cp)).toEqual({label, kind: 'space'})
      expect(classify(cp).whiteSpace).toBe(true)
    }
    for (const [cp, label] of [[0, 'NUL'], [9, 'TAB'], [11, 'VT'], [12, 'FF'], [0x85, 'NEL'], [0x2028, 'LS'], [0x2029, 'PS']] as const) {
      expect(marker(cp)).toEqual({label, kind: 'control'})
    }
    expect(marker(0x202e)).toEqual({label: 'RLO', kind: 'bidi'})
    expect(marker(0x2069)).toEqual({label: 'PDI', kind: 'bidi'})
    expect(classify(0x202e)).toMatchObject({bidi: 'RLO', bidiControl: true, defaultIgnorable: true})
    expect(marker(0x05d0)).toBeNull()
  })

  it('marks format and default-ignorable characters, including non-Cf selectors', () => {
    for (const [cp, label] of [
      [0x200c, 'ZWNJ'], [0x2060, 'WJ'], [0xad, 'SHY'], [0xfeff, 'BOM'], [0x2063, 'IS'],
      [0x180b, 'FVS1'], [0xfe0f, 'VS16'], [0xe0100, 'VS17'], [0xe01ef, 'VS256'],
    ] as const) expect(marker(cp)).toEqual({label, kind: 'hidden'})
    expect(classify(0xfe0f)).toMatchObject({category: 'Mn', variationSelector: true})
    expect(marker(0x034f)?.kind).toBe('hidden')
    expect(marker(0x0300)).toBeNull()
    expect(marker(0x1f469)).toBeNull()
    expect(marker(0x2800)).toEqual({label: 'BRAILLE', kind: 'hidden'})
  })
})

describe('Unicode 18 inspector', () => {
  it('only confirms complete listed sequences and keeps uncertain cases explicit', () => {
    expect(sequenceContext('\u{1f469}\u200d\u{1f4bb}')).toBe('emoji-zwj')
    expect(sequenceContext('\u2764\ufe0f')).toBe('emoji-variation')
    expect(sequenceContext('\u2764\ufe0e')).toBe('emoji-variation')
    expect(sequenceContext('0\ufe00')).toBe('standardized-variation')
    expect(sequenceContext('\ufe0f')).toBe('unverified')
    expect(sequenceContext('a\u200d')).toBe('unverified')
    expect(sequenceContext('\u200c')).toBe('unverified')
    expect(sequenceContext('a\ufe0f' + '\u0300'.repeat(10000))).toBe('unverified')
    expect(sequenceContext('e\u0300')).toBeNull()
  })

  it('recognizes all fully qualified ZWJ sequences in the independent emoji test file', () => {
    const file = new URL('../data/18.0.0/emoji/emoji-test.txt', import.meta.url)
    let tested = 0
    for (const raw of readFileSync(file, 'utf8').split('\n')) {
      const [hex, status] = raw.split('#', 1)[0].split(';')
      if (status?.trim() !== 'fully-qualified' || !hex.includes('200D')) continue
      const points = hex.trim().split(/\s+/).map(item => Number.parseInt(item, 16))
      if (sequenceContext(String.fromCodePoint(...points)) !== 'emoji-zwj') throw new Error('Unmatched ' + hex)
      tested++
    }
    expect(tested).toBe(1614)
  })

  it('distinguishes official names, aliases, corrections and absent names', () => {
    expect(unicodeVersion).toBe('18.0.0')
    expect(lookup(0x0a)).toMatchObject({name: 'LINE FEED', nameType: 'alias', category: 'Cc'})
    expect(lookup(0x0a).aliases).toContainEqual({name: 'LF', type: 'abbreviation'})
    expect(lookup(0x01a2)).toMatchObject({name: 'LATIN CAPITAL LETTER OI', nameType: 'official'})
    expect(lookup(0x01a2).aliases).toContainEqual({name: 'LATIN CAPITAL LETTER GHA', type: 'correction'})
    expect(lookup(0xfeff)).toMatchObject({name: 'ZERO WIDTH NO-BREAK SPACE', nameType: 'official'})
    for (const cp of [0xe000, 0xf0000, 0x10fffd]) {
      expect(lookup(cp)).toMatchObject({name: '', nameType: 'none', category: 'Co', script: 'Unknown'})
    }
    expect(lookup(0x10ffff)).toMatchObject({name: '', nameType: 'none', category: 'Cn', bidi: 'BN'})
    expect(lookup(0xd800)).toMatchObject({name: '', category: 'Cs'})
    expect(lookup(0x1faeb).name).toBe('CRACKING FACE')
  })

  it('expands algorithmic names and preserves range boundaries', () => {
    expect(lookup(0xac00).name).toBe('HANGUL SYLLABLE GA')
    expect(lookup(0xd7a3).name).toBe('HANGUL SYLLABLE HIH')
    expect(lookup(0xd7a4).nameType).toBe('none')
    expect(lookup(0x4e12).name).toBe('CJK UNIFIED IDEOGRAPH-4E12')
    expect(lookup(0x2f89f).name).toBe('CJK COMPATIBILITY IDEOGRAPH-2F89F')
    expect(lookup(0x2ee5d).name).toBe('CJK UNIFIED IDEOGRAPH-2EE5D')
    expect(lookup(0x17000).name).toBe('TANGUT IDEOGRAPH-17000')
  })

  it('reports the primary script separately from Script_Extensions and applies scoped bidi defaults', () => {
    expect(classify(0x61)).toMatchObject({script: 'Latin', scriptExtensions: ['Latin']})
    expect(classify(0x0430).script).toBe('Cyrillic')
    expect(classify(0x30fc)).toMatchObject({script: 'Common', scriptExtensions: ['Hiragana', 'Katakana']})
    expect(classify(0x0590)).toMatchObject({category: 'Cn', bidi: 'R'})
    expect(classify(0x20cf)).toMatchObject({category: 'Cn', bidi: 'ET'})
    expect(classify(0x0627)).toMatchObject({script: 'Arabic', bidi: 'AL'})
    expect(classify(0x05d0)).toMatchObject({script: 'Hebrew', bidi: 'R'})
  })

  it('rejects invalid numbers before searching either table', () => {
    for (const cp of [-1, 0x110000, 0.1, NaN, Infinity]) {
      expect(() => lookup(cp)).toThrow(RangeError)
      expect(() => marker(cp)).toThrow(RangeError)
    }
  })

  it('agrees with UnicodeData on explicit names, classes, categories and range endpoints', () => {
    const file = new URL('../data/18.0.0/UnicodeData.txt', import.meta.url)
    for (const line of readFileSync(file, 'utf8').trim().split('\n')) {
      const [hex, name, category, , bidi] = line.split(';', 5)
      const point = lookup(Number.parseInt(hex, 16))
      if (point.category !== category || point.bidi !== bidi || (!name.startsWith('<') && point.name !== name)) {
        throw new Error('UnicodeData mismatch at U+' + hex)
      }
    }
  })

  it('reproduces binary property totals over all code points', () => {
    const totals = {whiteSpace: 0, bidiControl: 0, joinControl: 0, variationSelector: 0, defaultIgnorable: 0}
    for (let cp = 0; cp <= 0x10ffff; cp++) {
      const props = classify(cp)
      if (props.whiteSpace) totals.whiteSpace++
      if (props.bidiControl) totals.bidiControl++
      if (props.joinControl) totals.joinControl++
      if (props.variationSelector) totals.variationSelector++
      if (props.defaultIgnorable) totals.defaultIgnorable++
    }
    expect(totals).toEqual({whiteSpace: 25, bidiControl: 12, joinControl: 2, variationSelector: 260, defaultIgnorable: 4174})
  })
})
