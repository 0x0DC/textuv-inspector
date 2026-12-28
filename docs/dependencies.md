# Dependency and distribution review

The evaluation build uses browser APIs, local application modules, a local icon and generated Unicode tables. The app code is covered by the [MIT license](../LICENSE). The Unicode source data and derived tables carry the [Unicode License v3](../data/LICENSE-UNICODE.txt). The [data manifest](../data/unicode.lock.json) identifies the source files, sizes and digests. Both license texts travel with the static app and the local ZIP.

The npm lock contains **six direct and 85 transitive development packages**, including 50 optional entries for different platforms. The six direct tools cover bundling, type checking, Node declarations, unit tests, browser tests and accessibility checks. The license column records the declarations in the npm lock. It includes 48 MIT, 27 Apache-2.0, 14 MPL-2.0, one ISC and one BSD-3-Clause entry. Counts exclude the root project. A package for a different platform may be absent from an installation.

The build has no runtime npm dependency group. Vite’s module preload polyfill is disabled. Browser binaries, Node, npm, Python, the development dependencies and their bundled tools stay outside the static app. Anyone preparing a distribution that includes those tools should review their licenses, notices and bundled third-party components separately.

## Check a candidate

Run from the root of a clean source checkout. The first command works before installing packages. The full check follows the production build.

```sh
node scripts/check-distribution.mjs --source-only
npm ci --ignore-scripts
npm run build
npm run verify:distribution
```

The local checker reads files only. It compares the root declarations with the lock, checks the registry URL and integrity field format for each entry, and compares the inventory below with the lock. The full check compares installed names, versions and license declarations, looks for a nonempty license file and verifies that the two distributed license documents match the originals byte for byte. Optional packages are checked when present. npm verifies downloaded content during installation. Install scripts stay disabled, including the optional `fsevents` hook.

When dependencies change, inspect the lockfile diff, upstream license texts, bundled components, tool output and any changed lifecycle hooks. Compare `node scripts/check-distribution.mjs --inventory` with the table before replacing it. Review changes to sources or license families explicitly. An accepted declaration records what was inspected, without deciding legal compatibility.

## Source and media review

The checker traverses expected project directories and scans text for common home paths, private document links, e-mail addresses, embedded credentials and selected token or key patterns. It flags unexpected file types and symbolic links in the candidate tree. The only approved source `.txt` files are the Unicode manifest entries and the synthetic [28-byte sample](../tests/fixtures/d50.txt). In full mode the checker also scans the static build and checks for a reintroduced module preload helper. It skips Git metadata, installed tools, test reports, ZIP artifacts and Finder metadata. The archive creator verifies ZIP contents separately.

Before sharing, examine the exact staged file list, commit authorship and history, rendered screenshots and animation frames, file metadata and generated assets. Use synthetic input throughout. Keep private notes, local paths, credentials, personal contact details, captured traces and real clipboard or file content out of the repository. Pattern checks cannot identify all private material, inspect rendered pixels, verify license terms or detect every bundled dependency.

## Locked packages

| Package | Locked version | Declared license | Scope |
| --- | --- | --- | --- |
| `@axe-core/playwright` | 4.14.1 | MPL-2.0 | Direct |
| `@jridgewell/resolve-uri` | 3.1.3 | MIT | Transitive |
| `@jridgewell/sourcemap-codec` | 1.6.0 | MIT | Transitive |
| `@jridgewell/trace-mapping` | 0.3.31 | MIT | Transitive |
| `@oxc-project/types` | 0.164.0 | MIT | Transitive |
| `@playwright/test` | 1.66.1 | Apache-2.0 | Direct |
| `@rolldown/binding-android-arm-eabi` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-android-arm64` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-darwin-arm64` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-darwin-x64` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-freebsd-x64` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-linux-arm-gnueabihf` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-linux-arm64-gnu` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-linux-arm64-musl` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-linux-ppc64-gnu` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-linux-s390x-gnu` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-linux-x64-gnu` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-linux-x64-musl` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-openharmony-arm64` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-wasm32-wasi` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-win32-arm64-msvc` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/binding-win32-x64-msvc` | 1.6.0 | MIT | Transitive, optional |
| `@rolldown/pluginutils` | 1.1.2 | MIT | Transitive |
| `@types/chai` | 5.2.3 | MIT | Transitive |
| `@types/deep-eql` | 4.0.2 | MIT | Transitive |
| `@types/estree` | 1.0.11 | MIT | Transitive |
| `@types/node` | 24.19.5 | MIT | Direct |
| `@typescript/typescript-aix-ppc64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-android-arm64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-darwin-arm64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-darwin-x64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-freebsd-arm64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-freebsd-x64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-arm` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-arm64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-loong64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-mips64el` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-ppc64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-riscv64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-s390x` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-linux-x64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-netbsd-arm64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-netbsd-x64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-openbsd-arm64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-openbsd-x64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-sunos-x64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-win32-arm64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@typescript/typescript-win32-x64` | 7.1.2 | Apache-2.0 | Transitive, optional |
| `@vitest/mocker` | 5.1.2 | MIT | Transitive |
| `@vitest/spy` | 5.1.2 | MIT | Transitive |
| `assertion-error` | 2.0.1 | MIT | Transitive |
| `axe-core` | 4.14.1 | MPL-2.0 | Transitive |
| `chai` | 6.3.0 | MIT | Transitive |
| `detect-libc` | 2.1.2 | Apache-2.0 | Transitive |
| `es-module-lexer` | 2.3.2 | MIT | Transitive |
| `estree-walker` | 3.0.3 | MIT | Transitive |
| `expect-type` | 1.4.0 | Apache-2.0 | Transitive |
| `fdir` | 6.5.0 | MIT | Transitive |
| `fsevents` | 2.3.3 | MIT | Transitive, optional |
| `lightningcss` | 1.33.0 | MPL-2.0 | Transitive |
| `lightningcss-android-arm64` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-darwin-arm64` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-darwin-x64` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-freebsd-x64` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-linux-arm-gnueabihf` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-linux-arm64-gnu` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-linux-arm64-musl` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-linux-x64-gnu` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-linux-x64-musl` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-win32-arm64-msvc` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `lightningcss-win32-x64-msvc` | 1.33.0 | MPL-2.0 | Transitive, optional |
| `magic-string` | 1.5.3 | MIT | Transitive |
| `nanoid` | 3.3.20 | MIT | Transitive |
| `napi-windows-process-start-time` | 0.1.0 | MIT | Transitive, optional |
| `obug` | 3.0.0 | MIT | Transitive |
| `picocolors` | 1.1.1 | ISC | Transitive |
| `picomatch` | 4.0.7 | MIT | Transitive |
| `playwright` | 1.66.1 | Apache-2.0 | Transitive |
| `playwright-core` | 1.66.1 | Apache-2.0 | Transitive |
| `postcss` | 8.5.35 | MIT | Transitive |
| `rolldown` | 1.6.0 | MIT | Transitive |
| `source-map-js` | 1.3.0 | BSD-3-Clause | Transitive |
| `std-env` | 4.3.0 | MIT | Transitive |
| `tinybench` | 6.2.6 | MIT | Transitive |
| `tinyexec` | 1.6.0 | MIT | Transitive |
| `tinyglobby` | 0.2.17 | MIT | Transitive |
| `typescript` | 7.1.2 | Apache-2.0 | Direct |
| `undici-types` | 7.24.6 | MIT | Transitive |
| `vite` | 8.4.6 | MIT | Direct |
| `vitest` | 5.1.2 | MIT | Direct |
| `why-is-node-running` | 3.2.1 | MIT | Transitive |
