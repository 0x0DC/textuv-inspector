# Contributing to TextUV

A useful contribution starts with a small, reproducible example. Read the [code of conduct](CODE_OF_CONDUCT.md) and use the [private reporting process](SECURITY.md) for security or privacy vulnerabilities.

## Report a problem

- Search existing issues for the marker name, code point or affected control.
- Use the bug form. Give the app revision if known, browser and OS versions, interface language and whether you used a local server or cached app.
- Replace real text with artificial input. Describe invisible characters using code points or escapes, for example `co\u200Bdice`. The editor treats a typed escape literally. Explain how to construct the actual sample, or refer to a built-in example.
- For rendering differences, distinguish the code point, grapheme, script and byte counts involved. For access problems, include the input method and expected focus destination. Avoid screenshots showing private content or browser account details.

Feature requests should describe a task, the current result and a way to verify the improvement. Discuss new dependencies, storage, network access and bulk text transformations before implementing them.

## Submit a change

1. Start a focused branch from the current main branch. Follow the [development guide](docs/development.md) to install dependencies.
2. Add a regression test with synthetic data. Preserve raw file bytes, separate UV labels from content and keep the engine independent of the DOM.
3. Update English and Italian UI copy together. Verify keyboard focus, reflow and the effect on assistive technology. Update public documentation when behavior changes.
4. Run `npm test`, `npm run build` and the relevant browser checks. Report exact commands and untested environments in the pull request. Run the full suite before merging.
5. Keep generated builds, archives, local logs, personal paths and temporary screenshots out of the change. Use the [Unicode update procedure](docs/unicode.md#verify-and-regenerate-offline) for data changes. Preserve license notices and document the origin of new assets or datasets.

Keep a pull request limited to the intended change. Include the user-visible result, verification steps and any remaining risk. Submitting code or data requires the right to contribute it under the applicable [code](LICENSE) or [data](data/LICENSE-UNICODE.txt) terms.
