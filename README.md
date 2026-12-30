![TextUV Inspector — Reveal the invisible.](docs/media/banner.png)

# TextUV Inspector

TextUV is the violet text inspector in [**UV Suite by Orbita DC**](https://orbitadc.it/progetti/uv-suite/), a family of free, independent, open-source tools.

**Reveal the invisible.** Find out why two strings look the same but compare differently. TextUV shows the exact Unicode characters, explains how they fit together and lets you preview each change before applying it.

[Watch UV Mode](docs/media/textuv.gif) · [User guide](docs/user-guide.md) · [Build and test](docs/development.md) · [Privacy](PRIVACY.md) · [Roadmap](ROADMAP.md)

[**Open TextUV**](https://0x0dc.github.io/textuv-inspector/) · [About TextUV (Italian)](https://orbitadc.it/progetti/textuv/) · [Offline ZIP and checksums](https://github.com/0x0DC/textuv-inspector/releases/tag/v0.1.0-preview.2)

[![Verify TextUV](https://github.com/0x0DC/textuv-inspector/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/0x0DC/textuv-inspector/actions/workflows/verify.yml)

**Public preview 0.1.0-preview.2** · [Unicode 18.0.0](data/unicode.lock.json) · [MIT code](LICENSE) · [Unicode License v3](data/LICENSE-UNICODE.txt)

## UV Suite by Orbita DC

Select **TextUV / UV Suite** in the header to explore the family, even offline. The directory is built into TextUV. Choose a tool to open it online in a separate tab. Your document stays in TextUV.

| Tool | Purpose | Source |
| --- | --- | --- |
| [TextUV](https://0x0dc.github.io/textuv-inspector/) | Find hidden characters in text | [GitHub](https://github.com/0x0DC/textuv-inspector) |
| [TabUV](https://0x0dc.github.io/tabuv/) | Explore what a web page can see with Iride, the eye that guides you | [GitHub](https://github.com/0x0DC/tabuv) |
| [LinkUV](https://0x0dc.github.io/linkuv/) | Inspect web addresses and choose campaign fields to remove | [GitHub](https://github.com/0x0DC/linkuv) |
| [FileUV](https://0x0dc.github.io/fileuv/) | Compare a file’s extension, declared type and first bytes | [GitHub](https://github.com/0x0DC/fileuv) |
| [PhotoUV](https://0x0dc.github.io/photouv/) | Inspect and compare JPEG metadata | [GitHub](https://github.com/0x0DC/photouv) |

## Run TextUV

From the project directory, with Node.js 24 and npm installed, run the following commands.

```sh
npm ci --ignore-scripts
npm run build
npm run preview -- --port 4173 --strictPort
```

Open the [local app](http://127.0.0.1:4173/) while the server is running. The interface supports English and Italian. If you already have the built ZIP, use the [offline start instructions](docs/user-guide.md#run-an-extracted-zip) instead.

## Try three examples

| Open | What to look for |
| --- | --- |
| **Examples → Invisibles and emoji** | Turn on **UV Mode**. Select `ZWSP` in the word *codice* to see U+200B. Select `ZWJ` in 👩‍💻 to see how a joiner helps form a single emoji. |
| **Examples → Accents and NFC** | The fifth letter in *caffè* can be U+00E8 or U+0065 followed by U+0300. The words have five graphemes each and use six and seven UTF-8 bytes. The two NFC copies match. |
| **Examples → Latin vs Cyrillic** | Compare U+0061 and U+0430. The letters look similar in many fonts. Their scripts differ and NFC preserves the distinction. |

[![UV Mode with a zero-width space selected in the Character Inspector](docs/media/inspect.png)](docs/media/textuv.gif)

### Check a file byte for byte

1. Open the [28-byte sample](tests/fixtures/d50.txt) from a local checkout with **Open TXT**. It contains a UTF-8 signature, a hidden space, a joined emoji and three different line endings.
2. Select `ZWSP` in **UV Mode**. Its bytes occupy positions 5 through 7, counting from zero. **Download TXT** still returns the exact 28 input bytes.
3. Choose **Clean → Remove ZWSP → Preview**. Confirm that the proposed change saves three bytes, then choose **Apply**. The emoji and line endings survive.
4. Choose **Restore** to recover the original. **Copy** uses the selection or the current text body. **Download TXT** always exports the entire working document, including its original file signature when present.

## What stays on the device

The production app works in your browser without an account, analytics or a text-processing server. It keeps both documents and their undo histories in memory. Download anything you need before reloading. **Clear all** discards both documents, including their histories. Downloads and the system clipboard remain under your control.

The app caches its files and dictionary for offline use. Check **Local only → Ready offline** before disconnecting. Browsers can evict cached resources. Only language and accessibility preferences can be saved on request. Hosting providers, extensions, keyboards and browser recovery features have separate privacy implications. Read the [privacy guide](PRIVACY.md) before using sensitive data.

## Scope and limits

- Each document can contain up to 128,000 UTF-16 units. The input file limit is 384,000 bytes. Larger inputs require an explicit excerpt. A cleaning preview can contain up to 10,000 edits. These limits are provisional.
- Compare shows the first differing code point and the surrounding graphemes. It reports exact text, NFC equivalence and, for two complete file imports, original byte equality separately.
- TextUV uses local Unicode 18.0.0 names and properties. Browser-native grapheme boundaries, word boundaries and NFC can differ from that version. See the [corpus results](docs/unicode.md#native-corpus-observations). A finding alone says nothing about intent, authorship or safety.
- This is a preview. Physical mobile devices, assistive technology and broader browser coverage remain on the [validation roadmap](ROADMAP.md).

## Contribute and explore

Run `npm test` for the engine suite. The [development guide](docs/development.md) covers browser tests, performance measurements and archive checks. Use synthetic data for [contributions](CONTRIBUTING.md) and follow the [security policy](SECURITY.md) for private reports.

[Document model](docs/document.md) · [Compare and clean](docs/transforms.md) · [Unicode data](docs/unicode.md) · [Offline cache](docs/offline.md) · [Packaging](docs/package.md) · [Changelog](CHANGELOG.md)

[Verification record](docs/verification.md) · [GitHub workflows](docs/github.md) · [Workflow definitions](.github/workflows) · [Dependency inventory](docs/dependencies.md) · [Code of conduct](CODE_OF_CONDUCT.md)

TextUV code is distributed under the [MIT license](LICENSE). The Unicode Character Database, test corpora and emoji data come from Unicode, Inc. under the [Unicode License v3](data/LICENSE-UNICODE.txt). The [source manifest](data/unicode.lock.json) records the source URLs and checksums.
