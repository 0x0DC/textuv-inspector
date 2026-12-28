# Local preview verification

**0.1.0-local · December 28, 2026**. The [local badge](media/checks.svg) describes a local run against this preview. It records a fixed result and does not query any external badge service. Check the [verification workflow](../.github/workflows/verify.yml) for the automated job definition.

| Check | Local result |
| --- | --- |
| TypeScript and Unicode input verification | Passed with the pinned Unicode 18.0.0 files |
| Engine and document tests | 56 passed |
| Production browser tests | 25 passed in each of Chrome 159, Playwright Firefox 162 and Playwright WebKit 27.2 on macOS |
| Sample integrity | The downloaded 28-byte file matched the original. Removing only U+200B left 25 bytes. Restore brought back all 28 bytes. |
| Static and offline review | Service worker eviction and failed update cases passed. The same 28-byte file was recovered on loopback under both a project subpath and the extracted ZIP path. |

Run these commands from a fresh checkout with the [browser prerequisites](development.md).

```sh
npm ci --ignore-scripts --include=dev --include=optional
npm run build
npm run verify:distribution
npm test
npm run test:e2e
```

All examples, screenshots and animation frames use synthetic text. The banner reuses the app's original cursor mark and waveform. The [demo](media/textuv.gif) shows the inspector stepping through a zero-width space, a nonbreaking space and the joiner inside an emoji. The [user guide](user-guide.md) provides still images and keyboard controls.

## Scope of the results

The browser suite includes keyboard checks, narrow viewports, simulated touch and composition, automated accessibility rules, clipboard denial, inert markup, a loopback request observer and storage checks. There was no physical mobile or screen reader certification. Real devices, additional browser versions and an independent system-level traffic observation remain on the [roadmap](../ROADMAP.md).

The [native corpus results](unicode.md#native-corpus-observations) record differences from Unicode 18.0.0. The [engine](benchmarks.md) and [browser](browser-benchmark.md) measurements describe specific local runs. They are not hard guarantees for other machines. Refresh this record and its badge when changing the preview or test counts.
