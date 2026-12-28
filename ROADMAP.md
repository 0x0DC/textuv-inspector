# TextUV roadmap

The current preview focuses on finding one meaningful difference between two strings, explaining its context and making any correction reversible. This roadmap gives priorities without promising dates.

## Before a stable release

- **Browser and device coverage.** Exercise the two most recent major versions of Chrome, Edge, Firefox and Safari, plus real iPhone, iPad and Android devices. Check composition, text selection, file handling and touch.
- **Accessibility.** Verify the primary flows manually with VoiceOver, NVDA and TalkBack. Test zoom, contrast, keyboard focus, reading order and motion preferences. Automated checks cover only part of the WCAG 2.2 AA target.
- **Performance.** Measure input response, first useful result and cancellation on a mid-range Android phone and a reference iPad. Set supported sizes from the more restrictive device. Current [engine](docs/benchmarks.md) and [browser](docs/browser-benchmark.md) measurements are preliminary.
- **Privacy and offline behavior.** Repeat the browser checks with independent network observation. Verify that app data stays local through edits, installation, cache loss, interrupted updates and reopening.
- **Distribution.** Compare a static build under the intended hosting path and an extracted ZIP from the same revision. Verify their contents, checksums, third-party notices and recovery steps before a manual release decision.

## Next investigations

1. Extend comparison beyond the first difference. Keep exact equality distinct from results on transformed copies.
2. Evaluate additional normalization forms and lookalike analysis for identifiers. Document limitations across scripts before adding any warning.
3. Revisit cleaning profiles, a standalone character explorer and installable offline use after validating the individual workflows. Any future local model would need a demonstrated benefit and a separate privacy review.

Use the [feature request process](CONTRIBUTING.md) to describe a concrete example and expected behavior.
