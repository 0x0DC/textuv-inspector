# GitHub verification and candidate review

The verification and candidate workflows only request read access to repository contents. Checkouts discard credentials and Node package caching is disabled. Neither workflow pushes commits, creates a release, starts a Pages deployment or needs a repository secret. Running them on GitHub will send build logs to Actions. A successful manual run also stores a downloadable review bundle. Use synthetic input throughout.

## Repository setup

1. Set the default branch to `main`. Enable Issues and pull requests. Disable the wiki and Discussions. Keep branch-based Pages publication off.
2. Run [Verify TextUV](../.github/workflows/verify.yml) on the first authorized push. It also runs on pull requests targeting `main`. Both events run the same **TextUV verification** job on Ubuntu 24.04.
3. In the [branch rules for main](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), require a pull request and the **TextUV verification** check from GitHub Actions. Require a current branch, disable force pushes and deletion, and apply the rules without bypass. Confirm the rule blocks a pull request while the check is pending or failing. Keep the manual candidate job separate from required checks.
4. If the intended visibility or permissions prevent enforcement, resolve that before opening the repository to contributions. This setup checklist does not establish that protections are active.

## What runs

Both jobs install locked npm packages using `npm ci --ignore-scripts --include=dev --include=optional`. The build verifies the pinned Unicode inputs, checks TypeScript, bundles the app and creates the offline worker. The distribution review checks source files, dependency metadata, licenses and output inventory. The jobs then run Vitest and Playwright against the production files.

The [Ubuntu 24.04 runner image](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md) supplies Google Chrome for Playwright's `chrome` channel. The locked Playwright CLI installs its Firefox and WebKit builds and their Linux dependencies using [Playwright's CI installer](https://playwright.dev/docs/ci). The Linux dependency and browser download steps have separate four-minute limits. Browser downloads use a 20-second socket timeout and the locked Playwright CLI’s built-in retries. If either step fails, inspect its log before rerunning the job. Chrome and the runner image can change. Record their versions when investigating differences.

## Prepare a review bundle

From **Actions → Prepare TextUV candidate**, follow the [manual workflow instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). Select `main` and enter its full 40-character lowercase commit SHA. The [candidate workflow](../.github/workflows/candidate.yml) compares this input with the event SHA and the actual checkout. A moved branch, a tag or an abbreviated SHA fails the check. Review the intended revision before dispatching.

The **TextUV candidate** job builds once. It packages the same static files as a Pages tree and an offline ZIP. It extracts both, checks them against the build and reopens each copy offline in Chrome. The smoke test inspects U+200B and checks the downloaded 28-byte fixture byte for byte. The Pages test uses `/textuv-inspector/`. Change that test path if the repository slug changes.

On success the job retains one Actions artifact for seven days, subject to repository retention settings. After extracting the outer artifact, expect the following files.

| File | Purpose |
| --- | --- |
| `TextUV-pages-<version>.tar.gz` | Static root for review, with `index.html` at the archive root |
| `TextUV-<version>.zip` | The same root under `dist/`, plus the bilingual offline guide |
| `BUILD.txt` | Commit, app and Unicode versions, tool versions and run URL |
| `dist.sha256` | SHA-256 digests relative to the extracted static root |
| `SHA256SUMS` | SHA-256 digests for the two archives, build record and file manifest |

Compare the digests with the original run summary. On a clean Linux directory containing the extracted review bundle, verify both copies with these commands.

```sh
sha256sum -c SHA256SUMS
mkdir pages extracted
tar -xzf TextUV-pages-*.tar.gz -C pages
unzip -q TextUV-*.zip -d extracted
(cd pages && sha256sum -c ../dist.sha256)
(cd extracted/dist && sha256sum -c ../../dist.sha256)
diff -r pages extracted/dist
```

On macOS use `shasum -a 256 -c` in place of `sha256sum -c`. Keep the run URL, exact commit and digests together. A rebuild or changed revision requires a new review. Browser automation covers only part of release readiness. Check physical devices, assistive technology, performance, privacy, offline recovery and the actual hosting configuration before authorizing a release.

## Publish a reviewed preview

A push or pull request never deploys the app. After manual review, run [Publish TextUV Pages](../.github/workflows/pages.yml) on `main` with the full commit SHA in `revision` and the numeric candidate run ID in `run_id`. The first job checks the run, successful attempt, branch, revision, archive hashes and static file list before staging the files. Only the deployment job receives Pages write and OIDC permissions. It checks the branch tip again and deploys to the `github-pages` environment without rebuilding.

Create a GitHub pre-release at the same commit with the verified ZIP, Pages archive, SHA256SUMS, build record and file manifest. Download the assets again and compare both the published site and extracted ZIP against `dist.sha256`. Test offline reopening with synthetic input. Keep outstanding device and accessibility checks visible in the release notes.

## Action revisions

The workflows use [full commit pins](https://docs.github.com/en/actions/reference/security/secure-use). For each update, compare the upstream release tag with the exact commit, inspect the changes and permissions, then update the corresponding pin and version comment in every workflow where used.

| Upstream release | Pinned commit |
| --- | --- |
| [actions/checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1) | [`3d3c42e5aac5ba805825da76410c181273ba90b1`](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1) |
| [actions/setup-node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0) | [`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`](https://github.com/actions/setup-node/commit/8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce) |
| [actions/upload-artifact v7.0.2](https://github.com/actions/upload-artifact/releases/tag/v7.0.2) | [`cf430e030ddbb5b0abf93d22962f4752f3646cd9`](https://github.com/actions/upload-artifact/commit/cf430e030ddbb5b0abf93d22962f4752f3646cd9) |
| [actions/upload-pages-artifact v5.0.1](https://github.com/actions/upload-pages-artifact/releases/tag/v5.0.1) | [`184611a949513b20f61dfa428290541c8711cfdf`](https://github.com/actions/upload-pages-artifact/commit/184611a949513b20f61dfa428290541c8711cfdf) |
| [actions/deploy-pages v5.0.1](https://github.com/actions/deploy-pages/releases/tag/v5.0.1) | [`368f82528645a54fb793d4d04e342629a3f51346`](https://github.com/actions/deploy-pages/commit/368f82528645a54fb793d4d04e342629a3f51346) |
