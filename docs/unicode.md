# Unicode data and native text behavior

TextUV ships Unicode 18.0.0 properties and names in local modules. A lookup never sends the text, code point or its derived values to a server. The browser supplies grapheme and word boundaries through `Intl.Segmenter` and NFC through `String.prototype.normalize`. Results from these native APIs can vary across platforms.

## Reading the Inspector

Select a point in UV Mode. For a character made of multiple code points, use the numbered controls to inspect each component in logical order. For example, the woman technologist emoji contains U+1F469, U+200D and U+1F4BB. The middle component joins the others. A CRLF also has two components and counts as one line break.

Line numbers, positions by code point and columns by grapheme start at 1. Technical offsets start at 0 and exclude the upper bound. In a signed UTF-8 file containing `co\u200Bdice`, the invisible U+200B is at position 3 on line 1. Its bytes occupy `[5, 8)`, including the three signature bytes when measuring the offset. The UTF-16 range `[2, 3)` refers to the body, which excludes the signature. After editing, byte offsets refer to the current export. For pasted text, the original source bytes are unknown.

## Local API

Import the following functions from [unicode.ts](../src/core/unicode.ts). The numeric API accepts integers from 0 to 0x10FFFF, including isolated UTF-16 surrogates for diagnostic purposes.

| Function | What it returns |
| --- | --- |
| `lookup(cp)` | An English name, its source in `nameType`, all typed aliases and all classified properties. The first alias supplies the display name for an unnamed control. A point with neither a name nor an alias returns an empty name and `none`. |
| `classify(cp)` | General category, primary script, script extensions, bidirectional class, white space, bidi and join controls, variation selectors and default ignorables. |
| `marker(cp)` | A single badge or `null`. Directional controls take precedence over other controls, separators and hidden formatting. Ordinary space gets `SP` so the view can filter it. U+2800 is marked explicitly because the Braille blank can look empty. |
| `sequenceContext(grapheme)` | Exact match for a listed ZWJ emoji, emoji variation or standardized variation. Other clusters with join controls or selectors return `unverified`. All remaining clusters return `null`. Pass the entire grapheme from the full body, including context outside a selection. |

Workers can import [unicode-markers.ts](../src/core/unicode-markers.ts) directly to omit the name dictionary. Marker labels are display aids. Keep original characters when copying, editing or exporting. A marker alone cannot establish intent or determine whether deletion is appropriate.

The generated dictionary covers 172,808 official names. DerivedName provides Hangul syllable names explicitly and hexadecimal patterns for ranges including CJK ideographs. The 4,509 property intervals include scoped bidirectional defaults for unassigned points. An omitted Script_Extensions entry inherits the primary script.

Sequence recognition covers 1,614 recommended ZWJ emoji sequences, 742 emoji variations and 1,437 standardized variants. The Ideographic Variation Database and script-specific joining rules are outside this coverage. Recognition describes a listed sequence. Actual rendering also depends on the device and fonts.

## Verify and regenerate offline

The [source manifest](../data/unicode.lock.json) pins versioned Unicode URLs, byte lengths, SHA-256 digests, the license and generator revision. [Unicode License v3](../data/LICENSE-UNICODE.txt) covers the data. Include this notice in every distribution. The upstream text files and test fixtures remain outside the browser bundle.

```sh
npm run unicode:check
npx --no-install vitest run tests/unicode.test.ts
node scripts/unicode.mjs --generate
```

The check compares local bytes to the manifest and rebuilds all three generated tables in memory. Any mismatch fails the check. Generation also checks the input manifest before writing the TypeScript files. Neither operation downloads files.

To review a future release, obtain the files from the versioned Unicode directories in a separate proposed change. Compare upstream release notes, headers, byte lengths, digests and license terms. Update the version, file list and generator revision as appropriate. Only after reviewing those sources, run `node scripts/unicode.mjs --lock` to replace the manifest and regenerate tables. Review new and removed ranges, aliases, names, selectors and sequences. Repeat the checks, inspect changes in native test results and update the static distribution notice before accepting the change.

## Native corpus observations

Run against the installed Node runtime or a locally available Playwright browser. Repeat with `--locale it` for Italian. The browser uses a blank page in an offline context. Only the pinned Unicode fixtures enter the evaluator.

```sh
node scripts/unicode-corpus.mjs --locale en
node scripts/unicode-corpus.mjs --browser chrome --locale en
node scripts/unicode-corpus.mjs --browser webkit --locale en
node scripts/unicode-corpus.mjs --browser firefox --locale en
```

The report includes the first ten differences as one-based fixture line numbers, or decimal code points for the identity check. A missing API or empty test group fails the command. Add `--strict` to fail on any difference. NFC checks all five columns of each case and checks identity on assigned scalar values outside Part 1. The boundary tests compare the full ordered list of UTF-16 offsets with the default break fixtures. The word test measures boundaries independently of word counting by `isWordLike`.

On 2026-12-28 on macOS 27.3, the resolved segmenter locales were `it` and `en` respectively. Both runs produced the same totals for each environment. Counts below are **differing cases / checked cases**.

| Environment | NFC cases | NFC identity | Grapheme breaks | Word breaks |
| --- | ---: | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 66 / 20,171 | 0 / 293,187 | 10 / 853 | 17 / 1,944 |
| Playwright WebKit 27.2 | 66 / 20,171 | 0 / 293,187 | 10 / 853 | 17 / 1,944 |
| Playwright Firefox 162.0.1 | 66 / 20,171 | 0 / 293,187 | 10 / 853 | 17 / 1,944 |
| Node 24.11.1, ICU 77.1, Unicode 16.0 | 134 / 20,171 | 0 / 293,187 | 18 / 853 | 2 / 1,944 |

Firefox needed a fresh temporary macOS home for the test process via `CFFIXED_USER_HOME` because its default profile directory was unavailable. The WebKit result applies to the automation engine. Separate Safari and mobile tests remain necessary.

Browser differences include combining mark ordering with U+05C8 in NormalizationTest line 17585, a Devanagari virama followed by KA in GraphemeBreakTest line 179 and a colon between letters in WordBreakTest line 1361. Native Unicode versions and locale tailoring can affect these results. The local tables are tested separately against the complete UnicodeData file, binary property totals over all code points and the fully qualified emoji ZWJ cases in emoji-test.
