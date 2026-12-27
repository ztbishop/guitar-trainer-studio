# Guitar Trainer Studio: instructions for coding agents

## Branches and owner approval

- Do all development, testing, fixes, documentation and release preparation on `dev`, tracking `origin/dev`. Leave the working folder on `dev`. The owner authorized routine backups to this branch only on 2026-12-16. This supersedes older instructions and stage examples.
- `main` serves the live site. Never push directly to `main`. Only merge a `dev` → `main` pull request when the owner explicitly approves sending those specific changes to `main` or the live site. A request to save, commit, push to GitHub, back up, prepare a release or fix a bug is insufficient. Approval applies once. If the scope changes, get fresh approval.
- Never enable auto-merge, bypass or weaken branch rules, change the Pages source, or deploy through another route to avoid this approval. A release request alone does not authorize changing `main`. The owner can explicitly request both the merge and the release in one message.

## Keep branches aligned after each approved publication

- Follow [Publishing](docs/PUBLISHING.md) for every approved `dev` → `main` promotion, including site updates without a release. Fetch both tips and verify `origin/main` is an ancestor of the reviewed `origin/dev`. Use the required pull request with a merge commit to preserve the reviewed commits. Avoid squash and rebase.
- GitHub adds a merge commit to `main`. Fetch both tips again and verify the merge parents and tree against the approved base and head. With a clean `dev` still at that head and no intervening remote changes, run `git merge --ff-only origin/main` on `dev`, then `git push --no-follow-tags origin refs/heads/dev:refs/heads/dev`. This sync is part of the approved publication. Do not create another merge commit or a reverse pull request.
- While staying on `dev`, also fast-forward the local `main` ref if it exists, is an ancestor of `origin/main` and is unused by any worktree. Never discard local work. If tips moved, histories diverged or a safe fast-forward is unavailable, preserve the work and report the difference.
- Fetch both branches and verify `git rev-list --left-right --count origin/main...origin/dev` reports `0 0` and local `dev` matches `origin/dev`. Report the shared commit and Pages status. If an independent change prevented alignment, explain it. Never force an update to make counts match.

## Start each task

- Before editing, check `git status -sb`, the current branch and its upstream. If this folder is clean on `main`, switch to `dev` (track `origin/dev` on a fresh clone) and read its instructions. If switching could disturb local work, preserve it and resolve the branch issue before editing. Leave unrelated worktrees alone.
- Read `README.md`, `docs/TODO.md`, `docs/DEV-NOTES.md`, and `docs/ARCHITECTURE.md`, then relevant stage notes and source files.
- Preserve existing user changes.
- The user's latest instructions and agreed feedback specification take precedence over older suggestions. Dated implementation entries and stage notes record history; do not reintroduce superseded behavior.
- The owner describes intended behavior and is not a developer. Explain changes, results, and local checks in plain language.

## Working environment

- Edit this project folder directly. ZIP upload/download exchanges are no longer the normal workflow.
- Preserve VS Code Live Server and the owner's normal browser for WebMIDI testing with a Fishman Connect. Keep the app usable from localhost/127.0.0.1 without a build step.
- Preserve the existing UI, native alphaTab rendering/transport behavior, bundled assets, and modular file structure unless the task explicitly changes them.
- Keep one coding chat actively editing this shared folder at a time. Record durable decisions in project files; do not assume another chat's full transcript is available.
- Earlier ChatGPT discussions are in the project named **Guitar Trainer**. Treat them as optional historical context if accessible, not automatically loaded or authoritative over current decisions.

## Private extension boundary

- The owner maintains the Chrome extension separately in the private Lesson Bridge project. Do not restore extension source, ZIP packaging, store assets or installation/promotion instructions to this distribution or customer-facing README/Help.
- Preserve the trainer-side lesson receiver, review dialog, message compatibility and timing handling. Developer documentation and receiver tests remain here; see docs/LESSON-BRIDGE.md. This separation does not authorize changes or pushes in the private project.

## Implementation boundaries

- Runtime alphaTab integration belongs in `js/alphatab-host.js`. Existing tests may inspect the bundled native API directly.
- Keep MIDI normalization, grading/session logic, UI wiring, and visual projections separate. Visual feedback and Poly inference must not silently change grading.
- Both Poly and Hex currently grade pitch. Exact-string/position grading is deferred and must be explicitly scoped.
- Preserve independent Staff, tab highlight, and tab fret-number controls. All four Score feedback choices, including Poly inference, default on and persist independently (owner decision 2026-10-13). Poly inference remains a conservative display estimate, never a detected physical position. Restore the saved Practice mode (Realtime on first use) and Wait chord settings (One at a time/200 ms on first use) across score loads and sessions.
- Do not add deferred features or edit Piano Trainer as part of an unrelated stage.
- Display preferences persist across sessions/score loads: zoom, auto-scroll, fullscreen-on-Play, visible tracks, fretboard visibility and orientation. First-use defaults are 100%, auto-scroll on, practice-only, fretboard on, left-handed off and fullscreen-on-Play off. Saved choices, including fretboard off, override defaults. Disabling orientation while fretboard is hidden must retain its choice; restoring fullscreen preference must not request fullscreen outside the existing Play gesture.
- Virtual fretboard first-use defaults (owner decision 2026-10-24): Beat + Bar, note-name labels, alternate positions off and automatic panel sizing. Persist all fretboard display choices and manual sizing across score loads/sessions; retain hidden-panel choices and valid previously saved Beat/Next/Bar modes. Temporary targets, played markers and browsing/session state are not display preferences.

## alphaTab dependency changes

- Before updating alphaTab, read [the upgrade inventory](docs/ALPHATAB-UPGRADES.md). Stage the official candidate with `tools/alphatab/update-alphatab.ps1 -PrepareOnly`. Do not replace the pinned bundle directly, bypass the patch checks or qualify a version before running the listed regressions.
- Every new or changed vendor patch or host adapter must update that inventory, the relevant regression tests, and (for vendor edits) the patch plan, bundle hashes, manifest and source notices in the same task. Reapply a patch or prove that upstream preserves its behavior before retiring it. Check both classic and core/worker behavior where relevant.

## Verification and handoff

- Update relevant TODO, development notes, and architecture documentation as changes are made. Distinguish implemented behavior, automated evidence, user-confirmed behavior, and pending hardware/browser acceptance.
- When a change affects how players set up, use or troubleshoot the app, check the player guides in the same task. Update affected steps, control names, recommendations, examples and screenshots in README.md, docs/MEDIA-SYNC.md and the linked references. Keep the main guide brief. Verify relative links, images and existing section links in GitHub Markdown and the local HTML viewers. Both viewers read the same Markdown that GitHub displays.
- Run checks appropriate to the change. The regression suite is `node --test tests/*.test.js` with Node 22 or newer; use `node --check` for changed application modules where relevant.
- Automated tests do not substitute for physical MIDI/browser checks. Briefly describe what the owner should test locally.
- After verification, review the diff and outgoing commits. Stage only the task's files and make a descriptive commit with validation details. Recheck that the branch is `dev`, the upstream is `origin/dev` and `origin` points to [this repository](https://github.com/ztbishop/guitar-trainer-studio). Push with `git push --no-follow-tags origin refs/heads/dev:refs/heads/dev`. No confirmation is needed for this routine backup. Report the commit ID, branch and push result. Explain any failed checks or blocked steps.
- Routine updates do not change versions, tags or releases. Never force-push, rewrite history, replace tags or push all branches. Keep unrelated changes private.
- For an explicitly requested release, follow [Publishing](docs/PUBLISHING.md). Prepare metadata, notes and checks on `dev`. Publish only from the approved, verified `main` commit. If that requires a merge, the approval rule above applies. Use a new annotated tag and include changes, validation and known limitations. Mark betas as prereleases. Clarify an unclear version or beta/stable choice before publishing. Honor any explicit hold.
- Current baseline is **v1.14 (stable)**. `version.json` records `1.14`. Use two decimal places for new releases and advance by one hundredth unless the owner specifies a different version. The v1.0.0 release remains the first stable release. Preserve all existing tags, including the historical local `v0.0.3` and remote `v0.0.2`. Never replace them. Routine later updates still do not bump versions or create releases. Repository visibility and Pages activation are separate from release publication. See docs/PUBLISHING.md.
