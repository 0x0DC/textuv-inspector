# TextDocument

Each editor owns one `TextDocument` from `src/core/document.ts`. All content stays in memory. The model accepts strings and byte arrays. File selection, clipboard access, user prompts and asynchronous operations belong to the caller.

## What each value means

| Value | Contents |
| --- | --- |
| `original` | A copy of the complete original byte array, including the optional UTF-8 signature. Free text and examples return `null`. |
| `bom` | Whether the imported file had a separate signature. |
| `text` | Current body with exact separators. Use this for analysis, copying and cleanup. |
| `view` | Textarea value. Each CRLF or standalone CR appears as one LF. |
| `selection` | A copy of the current selection in view coordinates. |
| `bytes()` | A fresh array for the full current download, including the signature if present. |
| `revision` | Monotonic counter for this instance. Every load, clear and content change advances it, including undo and redo. |

`loadFile(bytes)` copies the input and separates exactly one leading `EF BB BF`. Strict UTF-8 decoding keeps any second U+FEFF in the body. A decoding error throws before replacing the current document. Zero-byte and signature-only files have an empty body and retain their distinct original arrays.

An untouched or restored file exports its original bytes. For a changed file, `bytes()` encodes the current body as UTF-8 with the original signature policy. Use the resulting bytes directly. A lone UTF-16 surrogate raises `TypeError` to prevent lossy replacement. When `!doc.bom && doc.text.startsWith('\ufeff')`, warn before downloading. Reopening those bytes as a TXT will interpret the first U+FEFF as a signature.

## Editing

All model offsets use zero-based UTF-16 code units and half-open ranges. `rawIndex(i)` maps from view to body and `viewIndex(i)` maps back. They clamp to the document and snap the interior of a surrogate pair or CRLF to its start. The model stores one offset per CRLF and uses binary search for both mappings. A file byte offset also accounts for UTF-8 encoding and the signature.

1. Capture the native selection before input. Use `select(start, end)` to remember selection changes without invalidating analysis.
2. Pass the resulting textarea value to `edit(newView, beforeStart, beforeEnd, inputType)`. Supply the native input type when available to distinguish forward and backward deletion at repeated line breaks. During IME composition, let the native control finish before submitting one change.
3. Use `paste(raw, start, end)` when the clipboard string is available. This preserves the exact separators supplied by the browser. The original source bytes are unknown.
4. On `AmbiguousEditError`, return to the last valid view and selection. Offer an explicit choice of normalized copy. Two originally separate breaks can otherwise merge into CRLF, or a repeated line can lose the wrong separator.

Newly typed breaks follow the current uniform separator. Mixed documents and documents without breaks use LF. `mixedEndings` and `newLine` expose that policy to the UI. A replacement preserves all separators outside its range.

## Recovery

- `loadFile` and `loadExample` replace the session history and set a restore point. Free text gets its restore point immediately before the first effective `clean(newRaw)`. Check the preview revision before calling it.
- Each edit, paste, cleanup or restore is one undoable change. Undo and redo retain the body and selection. A new change discards the redo branch.
- Each direction retains up to 100 snapshots and a budget of 2,000,000 UTF-16 code units, with at least the most recent inverse retained for a larger document. The restore point is independent of this limit.
- Use `hasContent` when deciding whether to confirm replacement or clearing. An empty view can still have recoverable data. Cancel pending work for both editors and call `clear()` on each. Reject late results by session and revision.

## Reproducible checks

Run `npm test -- tests/document.test.ts`. The D50 fixture contains 28 bytes. The ZWSP occupies file bytes [5, 8). Removing exactly that range produces 25 bytes, including the signature, and restoring recovers every initial byte. The suite also exercises mixed line endings, repeated breaks, selection mapping, invalid encodings, recovery and history limits.
