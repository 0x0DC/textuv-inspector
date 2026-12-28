/** All indexes are UTF-16 boundaries. The body excludes a file's UTF-8 signature. */
const SIGNATURE = new Uint8Array([0xef, 0xbb, 0xbf])
const HISTORY_LIMIT = 100
const HISTORY_UNITS = 2_000_000
type Selection = { start: number, end: number }
type Snapshot = { text: string, selection: Selection }

export class AmbiguousEditError extends Error {
  constructor() {
    super('Cannot preserve the original line endings or character boundaries')
    this.name = 'AmbiguousEditError'
  }
}

function project(text: string): string {
  return text.replace(/\r\n?/g, '\n')
}

/** Repeated text can make more than one minimal replacement fit the same view. */
function difference(old: string, next: string, hint: Selection | null, inputType: string,
                    mixed: boolean): Selection {
  let prefix = 0
  let suffix = 0
  const limit = Math.min(old.length, next.length)
  while (prefix < limit && old.charCodeAt(prefix) === next.charCodeAt(prefix)) prefix++
  while (suffix < limit && old.charCodeAt(old.length - 1 - suffix) === next.charCodeAt(next.length - 1 - suffix)) suffix++

  // Prefer the actual pre-edit selection over a diff on normalized text.
  const removed = old.length - next.length
  if (hint && hint.start <= prefix && old.length - hint.end <= suffix && hint.end - hint.start >= removed) {
    return hint
  }
  if (prefix + suffix > limit) {
    const first = limit - suffix
    const last = prefix
    // At repeated newlines the same deletion can keep different original bytes.
    if (hint && removed > 0) {
      const backwards = hint.start - removed
      const forwards = hint.end
      const back = backwards >= first && backwards <= last && !inputType.endsWith('Forward')
      const front = forwards >= first && forwards <= last && !inputType.endsWith('Backward')
      if (back !== front) {
        const start = back ? backwards : forwards
        return { start, end: start + removed }
      }
    }
    if (mixed && old.slice(first, last + Math.max(0, removed)).includes('\n')) {
      throw new AmbiguousEditError()
    }
    return { start: last, end: last + Math.max(0, removed) }
  }
  // A changed surrogate pair may have a shared high or low half.
  if (splitsPair(old, prefix) || splitsPair(next, prefix)) prefix--
  if (splitsPair(old, old.length - suffix) || splitsPair(next, next.length - suffix)) suffix--
  return { start: prefix, end: old.length - suffix }
}

function clampIndex(value: number, length: number): number {
  return Math.min(length, Math.max(0, Math.trunc(value) || 0))
}

function splitsPair(text: string, index: number): boolean {
  const first = text.charCodeAt(index - 1)
  const second = text.charCodeAt(index)
  return first >= 0xd800 && first <= 0xdbff && second >= 0xdc00 && second <= 0xdfff
}

/** Search CRLF positions. The nth collapsed break omits n preceding CRs in the view. */
function countBefore(offsets: number[], index: number, raw: boolean): number {
  let low = 0
  let high = offsets.length
  while (low < high) {
    const mid = (low + high) >>> 1
    const position = offsets[mid]! + (raw ? mid : 0)
    if (position < index) low = mid + 1
    else high = mid
  }
  return low
}

export class TextDocument {
  constructor(private readonly capacity=Number.MAX_SAFE_INTEGER) {}
  private body = ''
  private editor = ''
  private crlf: number[] = []
  private source: Uint8Array<ArrayBuffer> | null = null
  private checkpoint: string | null = null
  private signature = false
  private version = 0
  private cursor: Selection = { start: 0, end: 0 }
  private past: Snapshot[] = []
  private future: Snapshot[] = []
  private separator = '\n'
  private mixed = false

  get text() { return this.body }
  get view() { return this.editor }
  get revision() { return this.version }
  get bom() { return this.signature }
  get hasFile() { return this.source !== null }
  get original() { return this.source?.slice() ?? null }
  get canRestore() { return this.checkpoint !== null && this.body !== this.checkpoint }
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }
  get hasContent() {
    return !!this.body || this.source !== null || this.checkpoint !== null || this.canUndo || this.canRedo
  }
  get selection() { return { ...this.cursor } }
  get mixedEndings() { return this.mixed }
  get newLine() { return this.separator }

  private setBody(text: string) {
    this.body = text
    this.crlf = []
    for (let i = text.indexOf('\r\n'); i !== -1; i = text.indexOf('\r\n', i + 2)) {
      this.crlf.push(i - this.crlf.length)
    }
    this.editor = project(text)
    this.mixed = this.crlf.length > 0
      ? /\r(?!\n)|(?:^|[^\r])\n/.test(text)
      : text.includes('\r') && text.includes('\n')
    this.separator = this.mixed ? '\n' : this.crlf.length ? '\r\n' : text.includes('\r') ? '\r' : '\n'
    this.version++
  }

  /** Fail before replacing the old document. Do not consume a second U+FEFF. */
  loadFile(bytes: Uint8Array): void {
    const source = new Uint8Array(bytes)
    const signature = SIGNATURE.every((byte, i) => byte === source[i])
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
      .decode(source.subarray(signature ? SIGNATURE.length : 0))
    this.reset(text, source, signature)
  }

  loadExample(text: string): void { this.reset(text, null, false) }
  clear(): void { this.reset('', null, false, null) }

  private reset(text: string, source: Uint8Array<ArrayBuffer> | null, signature: boolean,
                checkpoint: string | null = text) {
    this.source = source
    this.signature = signature
    this.checkpoint = checkpoint
    this.past = []
    this.future = []
    this.cursor = { start: 0, end: 0 }
    this.setBody(text)
  }

  /** Store view coordinates only. Changing a selection must not invalidate an analysis. */
  select(start: number, end = start): void {
    const left = this.viewIndex(this.rawIndex(start))
    const right = this.viewIndex(this.rawIndex(end))
    this.cursor = { start: Math.min(left, right), end: Math.max(left, right) }
  }

  private remember(stack: Snapshot[], selection: Selection) {
    stack.push({ text: this.body, selection })
    // Keep at least the last inverse, even for one oversized document.
    let units = 0
    for (let i = stack.length - 1; i >= 0; i--) {
      units += stack[i]!.text.length
      if (i < stack.length - 1 && (units > HISTORY_UNITS || stack.length - i > HISTORY_LIMIT)) {
        stack.splice(0, i + 1)
        break
      }
    }
  }

  private change(text: string, before: Selection, after: Selection) {
    if (text === this.body) return
    this.remember(this.past, before)
    this.future = []
    this.setBody(text)
    this.select(after.start, after.end)
  }

  private traverse(from: Snapshot[], to: Snapshot[]) {
    const entry = from.pop()
    if (!entry) return
    this.remember(to, this.cursor)
    this.setBody(entry.text)
    this.cursor = entry.selection
  }

  undo(): void { this.traverse(this.past, this.future) }
  redo(): void { this.traverse(this.future, this.past) }

  restore(): void {
    if (this.checkpoint !== null) this.change(this.checkpoint, this.cursor, { start: 0, end: 0 })
  }

  clean(newRaw: string): void {
    if (newRaw === this.body) return
    this.checkpoint ??= this.body
    this.change(newRaw, this.cursor, this.cursor)
  }

  private validate(range: Selection) {
    const { start, end } = range
    if (!Number.isInteger(start) || !Number.isInteger(end) ||
        start < 0 || end < start || end > this.view.length ||
        splitsPair(this.view, start) || splitsPair(this.view, end)) throw new AmbiguousEditError()
  }

  private replace(range: Selection, inserted: string, expected: string, before: Selection) {
    this.validate(range)
    const { start, end } = range
    const raw = this.body.slice(0, this.rawIndex(start)) + inserted + this.body.slice(this.rawIndex(end))
    // Joining two previously independent separators may collapse them into one CRLF.
    if (raw.length>this.capacity) throw new RangeError('Document too long')
    if (project(raw) !== expected) throw new AmbiguousEditError()
    const caret = start + project(inserted).length
    if (raw === this.body) {
      this.select(caret)
      return
    }
    this.change(raw, before, { start: caret, end: caret })
  }

  edit(newView: string, beforeStart?: number, beforeEnd = beforeStart, inputType = ''): void {
    const next = project(newView)
    if (next === this.view) return
    const hint = beforeStart === undefined || beforeEnd === undefined
      ? null
      : { start: beforeStart, end: beforeEnd }
    if (hint) this.validate(hint)
    const range = difference(this.view, next, hint, inputType, this.mixed)
    const added = next.slice(range.start, next.length - (this.view.length - range.end))
    this.replace(range, added.replaceAll('\n', this.separator), next, hint ?? range)
  }

  /** Preserve clipboard text exactly as received, before textarea normalization. */
  paste(raw: string, start: number, end = start): void {
    const range = { start, end }
    this.replace(range, raw, this.view.slice(0, start) + project(raw) + this.view.slice(end), range)
  }

  rawIndex(viewIndex: number): number {
    let index = clampIndex(viewIndex, this.editor.length)
    if (splitsPair(this.editor, index)) index--
    return index + countBefore(this.crlf, index, false)
  }

  viewIndex(rawIndex: number): number {
    let index = clampIndex(rawIndex, this.body.length)
    if (splitsPair(this.body, index)) index--
    return index - countBefore(this.crlf, index, true)
  }

  /** Never let TextEncoder silently replace an isolated surrogate. */
  bytes(): Uint8Array<ArrayBuffer> {
    if (this.source && this.body === this.checkpoint) return this.source.slice()
    if (/[\ud800-\udfff]/u.test(this.body)) throw new TypeError('Invalid UTF-16')
    return new TextEncoder().encode(this.signature ? '\ufeff' + this.body : this.body)
  }
}
