# Developing TextUV

[User guide](user-guide.md) · [Contributing](../CONTRIBUTING.md) · [GitHub preparation](github.md) · [Dependencies](dependencies.md)

## Local setup

Use Node.js 24 and npm with the committed lockfile. The archive scripts also require Python 3.9 or later and the `python3` command. Run commands from the project root.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the loopback address printed by Vite. Development mode uses live refresh and skips service worker registration. Use synthetic input throughout development and testing. Run privacy, cache and archive checks against a production build.

## Where a change belongs

| Location | Responsibility |
| --- | --- |
| [src/core](../src/core) | DOM-independent text model, analysis, comparison, cleaning and Unicode lookup |
| [src/main.ts](../src/main.ts) | Working documents, input events, revision checks, file and clipboard operations |
| [src/web](../src/web) | Language and display preferences, editor views, inspector, previews and worker coordination |
| [src/worker.ts](../src/worker.ts) | Analysis, comparison and cleaning for larger requests |
| [data](../data) | Versioned Unicode sources, original license and source manifest |
| [scripts](../scripts) | Deterministic data generation, offline manifest, tests, benchmarks and packaging |
| [tests](../tests) | Synthetic fixtures, engine tests and browser flows |

Keep the engine independent of the UI. The [document model](document.md) distinguishes file bytes, the raw body and the textarea view. A CRLF occupies two raw units and one unit in the editor. Pass view indices through the document's conversion methods before reading raw ranges. Never insert UV labels into editable text.

The [comparison and cleanup reference](transforms.md) explains grapheme boundaries, conflicts and the shape of a preview. Reject stale asynchronous results after an edit, replacement, cancellation or clear. Use text nodes and direction isolation for all input-derived content. Keep interface copy in English and Italian.

## Verify the change

```sh
npm run check
npm test
npm run build
```

The build verifies the pinned Unicode inputs, checks TypeScript, bundles relative assets and prepares the offline worker. For a Unicode change, read [the regeneration procedure](unicode.md#verify-and-regenerate-offline) before touching the manifest. Keep byte-sensitive fixtures and original Unicode files under the existing Git attributes.

The browser suite uses Google Chrome, Playwright Firefox and Playwright WebKit. Install Google Chrome separately. Install the two matching Playwright engines from the locked development dependencies.

```sh
npx --no-install playwright install firefox webkit
npm run test:e2e
```

The test server needs port 4317 on loopback. Rebuild whenever the app changes. To isolate one failure, run a single spec, for example `npm run test:e2e -- tests/e2e/integrity.spec.ts --project=chrome`. A targeted engine test can run with `npm test -- tests/document.test.ts`.

### Select the appropriate checks

- **Byte preservation.** Reopen [the synthetic TXT](../tests/fixtures/d50.txt) after a download. Verify 28 identical bytes after inspection, 25 after removing only U+200B, and the original bytes again after restore.
- **Interaction.** Check focus and selection through UV Mode, keyboard navigation, bidirectional text and mixed line endings. Include both languages, narrow screens and reduced motion. Verify assistive technology and input methods on applicable real devices.
- **Privacy and offline.** Run the privacy and offline specs with a fresh browser profile. Confirm cache loss and recovery, readiness after a nested-path install and a fresh tab with no previous text. See [offline behavior](offline.md) and [privacy boundaries](../PRIVACY.md).
- **Performance.** Follow the [engine benchmark](benchmarks.md) and [browser pilot](browser-benchmark.md). Report the runtime and hardware alongside each result. Distinguish an automated desktop run from real mobile interaction.

## Preview and package

```sh
npm run package
npm run verify:distribution
npm run preview -- --port 4173 --strictPort
```

Open the [production preview](http://127.0.0.1:4173/). The [archive guide](package.md) covers byte checks and the offline exercise. For a candidate, record its revision, dependency lock, Unicode version, browser results and archive digest. Test the exact output that would be distributed. A change to that output requires another verification pass. Publishing is a separate manual decision.
