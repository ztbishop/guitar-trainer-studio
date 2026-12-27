# GitHub release, license and website publishing

The application is a static browser app. Publishing does not require npm, a frontend build, changing the alphaTab host or replacing the owner's Live Server/browser/Fishman setup.

## Development and the live site

Use `dev` for all work and routine backups. Follow [the agent instructions](../AGENTS.md) before editing or pushing. GitHub Pages serves the root of `main`. A push to `dev` is visible in the public repository but leaves the site and release downloads unchanged.

The [GitHub rule for main](https://github.com/ztbishop/guitar-trainer-studio/rules/29744201) requires a pull request and blocks force pushes and deletion. There are no bypass accounts. The owner is the sole maintainer, so no second GitHub reviewer is required. Agents must obtain the owner's explicit approval for each change to the live site.

1. Check the full difference between `origin/main` and `origin/dev`, including earlier work awaiting publication. Run the relevant checks. Explain what would go live, including any outstanding limitations.
2. Only proceed with a merge when the owner has explicitly approved that scope for `main`. A routine GitHub backup, a release request alone or approval for an earlier update does not grant this permission.
3. Use a pull request from `dev` into `main`. Check both branch tips and the proposed changes again before merging. If the scope changed, obtain fresh approval. Merge the reviewed head with a merge commit. Keep `dev` and leave auto-merge off.
4. Verify the merge parents, published tree and Pages build. Follow [the branch alignment steps](../AGENTS.md#keep-branches-aligned-after-each-approved-publication) to fast-forward clean `dev` to the verified merge commit and push only `dev`. Confirm both remote branches point to the same commit with zero commits ahead or behind. Preserve and report any intervening work. Leave the local folder on `dev`.

For browser updates, review changed modules against [the import map](ARCHITECTURE.md#browser-cache-across-deployments). Include changed dependencies and update the revision on the map loader, affected stylesheet links and recording frame URL together. Before promotion, run `node tests/run-cache-upgrade-browser.cjs <previous-site-directory>` with an unpacked copy of the previous main and Chrome with Playwright available.

## License on GitHub

The root `LICENSE` contains the standard GNU AGPL v3 text. README and [LICENSING.md](LICENSING.md) explicitly grant AGPL-3.0-or-later for original application content and identify exceptions. GitHub detects the root file automatically; there is no additional license setting to enable. Its label may say AGPL-3.0 even though our application grant permits later versions.

1. Open the repository's Code tab and select LICENSE. It should begin “GNU AFFERO GENERAL PUBLIC LICENSE”, Version 3.
2. Check the About/license area for AGPL-3.0. Detection can lag; the committed license and scope statements remain authoritative.
3. Keep the separate alphaTab/MPL source information, font/sound notices, Marked MIT and CC0 demo terms. Do not replace the root file with an all-components MPL or MIT license. See [the full inventory](LICENSING.md).
4. Release source archives include committed license files. Keep all of them if packaging a separate download. For public hosting, the corresponding source must be accessible to recipients; a private GitHub link is not a public source offer.

Official reference: [GitHub repository licensing](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

## Make the repository public when ready

The repository was private at beta preparation. Publishing a release does not change visibility; private releases remain restricted to people with access. The owner controls this change.

1. Review the tracked files and Git history before making them public, including project artwork/contribution rights. No personal practice captures or third-party music should be added without permission. Sonivox terms are recorded as declared by upstream, not independent sample clearance.
2. Open repository Settings → General → Danger Zone → Change repository visibility → Change to public. Follow GitHub's confirmation steps.
3. While signed out or in a private browser window, verify the repository, LICENSE, docs/LICENSING.md and the beta release/source download are accessible.

GitHub Free supports Pages for public repositories. Keeping a private repository requires a qualifying paid plan for Pages; the resulting site is generally public. This setup recommends a public source repository for the intended public open-source beta.

## Enable GitHub Pages

1. Open [repository Pages settings](https://github.com/ztbishop/guitar-trainer-studio/settings/pages).
2. Under Build and deployment, choose **Deploy from a branch**.
3. Select **main** and **/(root)**, then Save. Do not select `/docs`: the app's `index.html` is in the root.
4. Wait for the Pages build/deployment to finish. Check the Actions tab if it fails, then return to Pages and use the displayed Visit site link.
5. Enable **Enforce HTTPS** if offered. Expected default address: `https://ztbishop.github.io/guitar-trainer-studio/`. This address is a setup expectation until a live deployment is verified.
6. In a Web MIDI-capable desktop browser, open the site, allow MIDI permission and choose the Fishman/input configuration in Settings. Test one demo, a personal score, Play/Pause, Wait and Realtime. Confirm Help → License & Source and its public source link.

Root `.nojekyll` tells Pages to serve the committed static files without Jekyll processing. Runtime assets use relative/module-relative URLs so they remain under the repository subpath. License/notice files ship with the site. There is no backend or server installation on Pages, and the local launcher is not run there.

Browser library/preferences belong to the browser profile and origin. Back up the local library, then import it on the hosted site if wanted; local settings do not automatically migrate. Uploaded scores/recordings remain browser-side; this publishing procedure does not upload them to GitHub. Online recording providers still have their own connectivity/embedding constraints.

Every approved merge into `main` updates the website, even without a release. Existing release tags stay fixed.

Official reference: [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Release maintenance

Keep regression tests, experiments and development findings in the repository. The [archive rules](../.gitattributes) omit them from GitHub's generated ZIPs. Before tagging, run `git archive --format=zip -o guitar-trainer-check.zip HEAD` from the candidate checkout and extract it to a temporary directory. Check the exclusions, both launchers, all three demos, the formatted guide, and the licenses, notices and corresponding source materials under `docs/licenses` and `assets`. Start the local server from the extracted ZIP and open a demo and the guide. After publishing, repeat the ZIP check using the tagged GitHub download.

For an explicitly authorized release, confirm the version and release type and verify that the tag is unused. Prepare `version.json`, guidance and release notes on `dev`, run the checks and back up that branch. Follow the approval process above for any required merge. Tag the exact approved commit on `main` with a new annotated tag, push only that tag and publish the GitHub Release. Use the saved notes under `docs/releases` as the release body. Mark betas as prereleases. Verify the published tag, target commit, release status and downloads. Preserve older tags and unrelated changes. Keep repository visibility and Pages settings unchanged.

Stable v1.0.0 was explicitly authorized on 2026-10-29. Preserve the earlier beta release and all tags.

Beta v0.0.4 was explicitly authorized on 2026-10-24, lifting the prior documentation/licensing hold. Its checks and publication result belong in DEV-NOTES.md and the task handoff; physical hardware acceptance and actual public hosting are separate from automated evidence.

The [v1.14 stable release](releases/v1.14.md) includes text TAB repeats, PDF practice sheets and revised marking tools. [GitHub release](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.14)

The v1.13 stable release uses the existing GitHub Pages source, the root of `main`. [Release notes](releases/v1.13.md) · [GitHub release](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.13) · [Hosted trainer](https://ztbishop.github.io/guitar-trainer-studio/)

The [v1.12 release](releases/v1.12.md) introduced the official alphaTab 1.9.0 package.

The earlier stable version [v1.11](releases/v1.11.md) used the customized alphaTab 1.9.0 build. Keep the [recovery instructions](STOCK-READER.md) available when comparing versions.

Stable v1.0.2 was published on November 20, 2026. The annotated tag points to commit `7cfa56c`. [Release notes](releases/v1.0.2.md) · [GitHub release](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.0.2)
