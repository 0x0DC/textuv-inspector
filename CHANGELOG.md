# Changelog

## 0.1.0-preview.2 · 2026-12-30

- Open the UV Suite by Orbita DC directory from the TextUV header in English or Italian. The directory works offline and keeps the editor state intact.
- Choose another tool to open its public app in a separate tab. The links use fixed addresses and omit the referrer.

## 0.1.0-preview.1 · 2026-12-29

The first public preview is available on GitHub Pages and as an offline ZIP. The [roadmap](ROADMAP.md) lists the checks still needed before stable release.

- Analyze UTF-8 TXT files and pasted text with local Unicode 18.0.0 names, properties and selected sequence lists.
- Inspect hidden characters, special spaces, controls and bidirectional markers in read-only UV Mode. Explore individual components of combined graphemes.
- Compare the first differing code point, original file bytes and NFC copies. See which side would change under normalization.
- Preview selective cleaning by rule, range and occurrence. Undo the whole change or restore the original.
- Preserve UTF-8 signatures and existing line endings on round trips. Reject invalid UTF-8 without replacing the current work.
- Use English or Italian, opt in to saved display preferences, and reopen offline after the cache is ready.
- Run a local production build or create a verified ZIP with an English and Italian start guide.

See the [roadmap](ROADMAP.md) for remaining validation work.
