import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AmbiguousEditError, TextDocument } from '../src/core/document'

const encode = (text: string) => new TextEncoder().encode(text)
const d50 = new Uint8Array(readFileSync(new URL('./fixtures/d50.txt', import.meta.url)))
const d50Text = 'co\u200bdice\r\n👩\u200d💻\rA\n'

describe('UTF-8 import and export', () => {
  it('D50 retains all bytes during inspection, removes only bytes [5, 8), then restores all 28', () => {
    const doc = new TextDocument()
    doc.loadFile(d50)
    expect(doc.bom).toBe(true)
    expect(doc.text).toBe(d50Text)
    expect(doc.view).toBe('co\u200bdice\n👩\u200d💻\nA\n')
    expect(doc.mixedEndings).toBe(true)
    expect(doc.newLine).toBe('\n')
    const initial = doc.revision
    for (let i = 0; i < 20; i++) {
      doc.select(2, 3)
      expect(doc.text.slice(doc.rawIndex(2), doc.rawIndex(3))).toBe('\u200b')
      expect(doc.bytes()).toEqual(d50)
    }
    expect(doc.revision).toBe(initial)
    expect(doc.canUndo).toBe(false)
    doc.clean(d50Text.replace('\u200b', ''))
    expect(doc.bytes()).toEqual(new Uint8Array([...d50.slice(0, 5), ...d50.slice(8)]))
    expect(doc.bytes()).toHaveLength(25)
    expect(doc.original).toEqual(d50)
    doc.undo()
    expect(doc.selection).toEqual({ start: 2, end: 3 })
    expect(doc.bytes()).toEqual(d50)
    doc.redo()
    expect(doc.bytes()).toHaveLength(25)
    doc.restore()
    expect(doc.canRestore).toBe(false)
    expect(doc.bytes()).toEqual(d50)
    expect(doc.bytes()).toHaveLength(28)
    doc.undo()
    expect(doc.canRestore).toBe(true)
    expect(doc.bytes()).toHaveLength(25)
  })

  it.each(['', '\ufeff', '\ufeff\ufeffA', '\ufeffA\0B', 'A\0B', 'e\u0300'])(
    'round-trips %j with at most one signature', (source) => {
      const doc = new TextDocument()
      doc.loadFile(encode(source))
      expect(doc.bom).toBe(source.startsWith('\ufeff'))
      expect(doc.hasContent).toBe(true)
      expect(doc.text).toBe(source.replace(/^\ufeff/, ''))
      expect(doc.bytes()).toEqual(encode(source))
      doc.edit(doc.view + '!', doc.view.length)
      expect(doc.bytes()).toEqual(encode(source + '!'))
      doc.restore()
      expect(doc.bytes()).toEqual(encode(source))
    },
  )

  it('does not expose the original bytes to mutation by the caller', () => {
    const doc = new TextDocument()
    const input = d50.slice()
    doc.loadFile(input)
    input.fill(0)
    doc.bytes().fill(0)
    doc.original!.fill(0)
    expect(doc.bytes()).toEqual(d50)
  })

  it('rejects invalid UTF-8 before replacing text, selection, original or history', () => {
    const doc = new TextDocument()
    doc.loadFile(d50)
    doc.edit('x' + doc.view, 0)
    doc.select(4, 5)
    const revision = doc.revision
    for (const bad of [[0xff], [0xfe, 0xff], [0xc0, 0xaf], [0xed, 0xa0, 0x80], [0xef, 0xbb, 0xbf, 0xe2]]) {
      expect(() => doc.loadFile(new Uint8Array(bad))).toThrow()
      expect(doc.revision).toBe(revision)
      expect(doc.text).toBe('x' + d50Text)
      expect(doc.selection).toEqual({ start: 4, end: 5 })
      expect(doc.original).toEqual(d50)
    }
    doc.undo()
    expect(doc.text).toBe(d50Text)
  })

  it('keeps pasted U+FEFF in the body and rejects lossy surrogate conversion', () => {
    const doc = new TextDocument()
    doc.paste('\ufeffabc', 0)
    expect(doc.original).toBeNull()
    expect(doc.bom).toBe(false)
    expect(doc.text).toBe('\ufeffabc')
    expect(doc.bytes()).toEqual(encode('\ufeffabc'))
    for (const lone of ['\ud800', '\udfff']) {
      doc.paste(lone, 1)
      expect(() => doc.bytes()).toThrow(TypeError)
      doc.undo()
      expect(doc.bytes()).toEqual(encode('\ufeffabc'))
    }
  })
})

describe('raw and editor UTF-16 boundaries', () => {
  it('maps every boundary except the inside of a pair or a CRLF, which snaps left', () => {
    const doc = new TextDocument()
    doc.loadExample('a\r\n\r\n💻\n\rb')
    expect(doc.view).toBe('a\n\n💻\n\nb')
    expect(Array.from({ length: 9 }, (_, i) => doc.rawIndex(i))).toEqual([0, 1, 3, 5, 5, 7, 8, 9, 10])
    expect(Array.from({ length: 11 }, (_, i) => doc.viewIndex(i))).toEqual([0, 1, 1, 2, 2, 3, 3, 5, 6, 7, 8])
    doc.select(-1, Infinity)
    expect(doc.selection).toEqual({ start: 0, end: 8 })
    expect(() => doc.paste('x', 4)).toThrow(AmbiguousEditError)
    expect(() => doc.edit('x', 4, 8)).toThrow(AmbiguousEditError)
    expect(doc.canUndo).toBe(false)
  })

  it.each(['\r\n', '\r', '\n'])('uses uniform %j on Enter and preserves pasted separators', (line) => {
    const doc = new TextDocument()
    doc.loadExample('a' + line + 'bc' + line)
    expect(doc.mixedEndings).toBe(false)
    expect(doc.newLine).toBe(line)
    doc.edit('a\nb\nc\n', 3)
    expect(doc.text).toBe('a' + line + 'b' + line + 'c' + line)
    doc.paste('Z\r\nY\rQ\nX', 2, 5)
    expect(doc.text).toBe('a' + line + 'Z\r\nY\rQ\nX' + line)
    expect(doc.selection).toEqual({ start: 9, end: 9 })
    doc.undo()
    expect(doc.selection).toEqual({ start: 2, end: 5 })
    expect(doc.text).toBe('a' + line + 'b' + line + 'c' + line)
  })

  it('uses LF on Enter when mixed and preserves every separator outside the selection', () => {
    const doc = new TextDocument()
    doc.loadExample('a\r\nbc\rd\n')
    doc.edit('a\nb\nc\nd\n', 3)
    expect(doc.text).toBe('a\r\nb\nc\rd\n')
    doc.edit('a\nB\nd\n', 2, 5)
    expect(doc.text).toBe('a\r\nB\rd\n')
    doc.edit('a\nB\n💻\n')
    doc.edit('a\nB\n📁\n')
    expect(doc.text).toBe('a\r\nB\r📁\n')
  })

  it('requires an unambiguous range when deleting one of two different separators', () => {
    const doc = new TextDocument()
    doc.loadExample('a\r\n\rb')
    const revision = doc.revision
    expect(() => doc.edit('a\nb')).toThrow(AmbiguousEditError)
    expect(() => doc.edit('a\nb', 2)).toThrow(AmbiguousEditError)
    expect(doc.revision).toBe(revision)
    doc.edit('a\nb', 2, 2, 'deleteContentBackward')
    expect(doc.text).toBe('a\rb')
    doc.undo()
    doc.edit('a\nb', 2, 2, 'deleteContentForward')
    expect(doc.text).toBe('a\r\nb')
    doc.undo()
    doc.edit('a\nb', 1, 2)
    expect(doc.text).toBe('a\rb')
  })

  it('suspends edits that would silently fuse two separate line endings', () => {
    const doc = new TextDocument()
    doc.loadExample('a\rX\nb')
    expect(() => doc.edit('a\n\nb', 2, 3)).toThrow(AmbiguousEditError)
    expect(() => doc.paste('\n', 2)).toThrow(AmbiguousEditError)
    expect(doc.text).toBe('a\rX\nb')
    expect(doc.canUndo).toBe(false)
  })

  it('collapses a selection after pasting identical characters without changing history', () => {
    const doc = new TextDocument()
    doc.loadExample('a\r\nb')
    doc.select(0, 2)
    const revision = doc.revision
    doc.paste('a\r\n', 0, 2)
    expect(doc.selection).toEqual({ start: 2, end: 2 })
    expect(doc.revision).toBe(revision)
    expect(doc.canUndo).toBe(false)
  })
})

describe('session history', () => {
  it('captures free text only before the first applied cleanup and invalidates redo on a branch', () => {
    const doc = new TextDocument()
    doc.edit('co\u200bdice')
    const revision = doc.revision
    doc.clean(doc.text)
    doc.restore()
    expect(doc.revision).toBe(revision)
    expect(doc.canRestore).toBe(false)
    doc.edit('co\u200bdice!')
    doc.clean('codice!')
    doc.clean('CODICE!')
    doc.undo()
    expect(doc.text).toBe('codice!')
    doc.redo()
    expect(doc.text).toBe('CODICE!')
    doc.undo()
    doc.edit('codice?')
    expect(doc.canRedo).toBe(false)
    doc.restore()
    expect(doc.text).toBe('co\u200bdice!')
    expect(doc.revision).toBe(revision + 8)
  })

  it('bounds history independently of the checkpoint', () => {
    const doc = new TextDocument()
    doc.loadExample('a')
    for (let i = 0; i < 105; i++) doc.edit(doc.view + 'b', doc.view.length)
    let count = 0
    while (doc.canUndo) { doc.undo(); count++ }
    expect(count).toBe(100)
    expect(doc.text).toBe('abbbbb')
    doc.restore()
    expect(doc.text).toBe('a')
    const large = 'x'.repeat(1_000_001)
    doc.loadExample(large)
    doc.edit(large + '1')
    doc.edit(large + '2')
    doc.undo()
    expect(doc.text).toBe(large + '1')
    expect(doc.canUndo).toBe(false)
    doc.restore()
    expect(doc.text).toBe(large)
  })

  it('clears recoverable state even when the visible editor is empty', () => {
    const doc = new TextDocument()
    expect(doc.hasContent).toBe(false)
    doc.edit('temporary')
    doc.undo()
    expect(doc.view).toBe('')
    expect(doc.hasContent).toBe(true)
    doc.loadFile(d50)
    expect(doc.canRedo).toBe(false)
    doc.edit('', 0, doc.view.length)
    expect(doc.hasContent).toBe(true)
    const revision = doc.revision
    doc.clear()
    doc.undo()
    doc.redo()
    doc.restore()
    expect(doc.revision).toBe(revision + 1)
    expect(doc.hasContent).toBe(false)
    expect(doc.original).toBeNull()
    expect(doc.bom).toBe(false)
    expect(doc.selection).toEqual({ start: 0, end: 0 })
    expect(doc.bytes()).toHaveLength(0)
  })
})
