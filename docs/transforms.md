# Compare and Clean

Both functions consume complete working bodies with their original CR, LF and CRLF sequences. Keep the optional UTF-8 file signature separate. U+FEFF in a body always counts as content. Translate editor offsets to raw UTF-16 offsets before calling either function. An isolated surrogate raises `TypeError` before encoding can change it into U+FFFD.

## Compare

`compare(a, b, originalA?, originalB?)` reports three independent results.

| Field | Meaning | Unavailable |
| --- | --- | --- |
| `exact` | Both current bodies have the same sequence of code points, including line endings. | Never for valid input |
| `nfcEqual` | The runtime's NFC normalization of the two complete bodies produces the same result. Each side reports `nfcChanged`. | `null` if normalization is missing |
| `bytesEqual` | Both original file byte arrays match, including any signature. | `null` unless both originals are supplied |

Pass original bytes only for complete imports. Keep their comparison labelled as historical after either document changes. The per-side `bytes` field measures the current body alone. Empty bodies have zero lines. A final separator opens a final empty line. CRLF contributes two code points and one line break.

The first differing point has a zero-based raw `index`, a one-based code point `position`, and one-based `line` and grapheme `column`. The half-open range `[start, end)` encloses its full grapheme. Thus a change to the final component of an emoji still returns the complete sequence. Both components of CRLF occupy the same column. A shorter side returns a zero-width range at EOF with `codePoint: null`. A NUL character has code point zero. Identical bodies have `difference: null` on both sides.

The host supplies grapheme segmentation. Without `Intl.Segmenter`, `graphemes` is null, columns count code points, and the context falls back to one point or a whole CRLF. Display this limitation to the reader. Script names and other character properties belong to the inspector.

## Clean

`clean(text, options)` returns a preview. Calling it with no options preserves the body. Each enabled rule reads the same source revision.

| Option | Eligible source | Result |
| --- | --- | --- |
| `zwsp` | U+200B | Remove |
| `shy` | U+00AD | Remove |
| `spaces` | Selected numeric code points from `SPECIAL_SPACES`, or every listed space when true | Replace each with one U+0020 |
| `trailing` | U+0020 in a run ending at CR, LF, CRLF or the actual end of the body | Remove each selected space |
| `eol` | A whole line ending different from the chosen target | Convert to LF, CR or CRLF |

Use the half-open `range` to restrict the operation to complete tokens inside a selection. The end of a selection never creates a line ending. Use `only` to include occurrences by their zero-based source start offsets. An empty list selects none. `exclude` wins over `only`. A repeated offset still identifies a single occurrence.

The scanner consumes disjoint source tokens once. If a special space becomes an ordinary space at the end of a line, it stays there until a separate preview requests its removal. Candidates that would split an existing grapheme increment `skipped`. Without runtime segmentation, only ASCII documents can be cleaned. A second check detects joins introduced by the edits, such as a new flag, a combining mark attaching to a letter, or CR and LF merging across a deletion. Affected source edits appear in `conflicts`. The proposed text remains visible for review and `canApply` stays false. Exclude the conflicting offsets or change the rules and regenerate the preview.

The result contains ordered `edits` in original coordinates, a unique `count`, proposed `text`, and UTF-8 totals. Set `bom: true` to include three signature bytes in both totals. For D50, removing just the ZWSP at offset 2 changes the signed size from 28 to 25 bytes and preserves all three separator types and the emoji.

## Integration and limits

1. Attach the document identity, revision and selected options to each request. Invalidate the preview on any change, including undo, a document switch or a new selection.
2. Display the proposed edits and both byte totals. Require a current preview, `canApply` and explicit confirmation before committing anything.
3. Apply the full proposed body in a single undoable transaction, preserving the original file and its signature separately.

Comparison retains only the first difference on each side and uses temporary normalized strings. Cleaning may allocate one byte per UTF-16 unit plus a sentinel for each of the input and proposed grapheme boundary maps. The local preview ceiling is 10,000 edits. Above that ceiling `limited` is true, the returned body remains unchanged and the edit list is empty. Offer a smaller explicit selection. This ceiling bounds preview records. The caller still enforces the measured device limit for input size and runs expensive work in a cancellable worker.

Run the synthetic checks with `npm test -- tests/compare.test.ts tests/clean.test.ts`. Browser integration, revision handling, export, undo and device benchmarks require separate checks.
