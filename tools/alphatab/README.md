# Updating official alphaTab files

Trainer uses stock alphaTab 1.9.0. The [qualified package record](stock/1.9.0.json) covers that exact archive and its 17 files. Each new update must pass qualification. Keep the previous app and a verified full library backup for [recovery](../../docs/STOCK-READER.md). Back up local media separately.

## Try an update

Open PowerShell in the GuitarTrainerStudio folder. Use the exact stable version you want to test.

```powershell
.\tools\alphatab\qualify-alphatab.cmd 1.9.0
```

The command stages the official package, copies Trainer into an isolated test folder, runs the updater checks, Node tests and browser regressions, and prints the folder containing the report. The installed files stay in place. A failed gate stops the process. Inspect the named log and rerun from the beginning after fixing it. The scripts need Windows PowerShell, tar.exe, Node.js 22 or newer, Playwright and Chrome. Set `GTS_PLAYWRIGHT_MODULE` to the Playwright module directory if necessary. No other checkout is required.

Check the proposed update against the [upgrade inventory](../../docs/ALPHATAB-UPGRADES.md), including the player's own recordings, library, screen and print output, MIDI controller and backup recovery. Optional external fixtures can report skips in the Node log. Check the skipped cases before release. The automated checks cannot hear a recording or play a guitar.

## Install after review

When ready, rerun the same command with `--install`. Close playback and avoid reloading any tab until replacement completes.

```powershell
.\tools\alphatab\qualify-alphatab.cmd 1.9.0 --install
```

This requests a full fresh qualification and installation. On success, the exact package integrity and all 17 asset fingerprints are registered in `tools/alphatab/stock/<version>.json`. The new files come from the same tested archive. The updater rechecks the entire installation, including the generated manifest. The previous directory remains under `tools/alphatab/.backups`. A move or rehash failure triggers restoration of that previous directory. Check the printed result before reopening Trainer. If a locked file prevented recovery, close Trainer and use the preserved complete build.

Reload every tab after a successful replacement. Check startup, printing, practice, recorded playback and physical MIDI. Review source links and licenses in [LICENSING.md](../../docs/LICENSING.md). Inspect the Git diff. These commands do not change the Trainer version or publish anything.

## Verify, stage or recover

`update-alphatab.ps1` supports three operations. All read the official npm package without source transformations.

- Add `-CheckOnly` to validate a download without keeping it. This verifies the package, not your working copy.
- Add `-PrepareOnly` to retain the archive and a candidate under `tools/alphatab/.work`. This does not authorize installation.
- With neither switch the updater allows only a previously qualified exact version. Changing the version, integrity or any required file invalidates the check.

For offline checks, specify an existing archive with a known package record. The same SHA-512 and file checks apply.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\alphatab\update-alphatab.ps1 -Version 1.9.0 -PrepareOnly -ArchivePath "C:\path\to\alphatab.tgz"
.\tools\alphatab\qualify-alphatab.cmd 1.9.0 --archive "C:\path\to\alphatab.tgz"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\alphatab\test-updater.ps1
```

The last command runs offline updater tests in a disposable directory. The qualification report, logs and trial app stay in `tools/alphatab/.work/run-*`. These files and the backups are excluded from source control.

For an ordinary stock update, restore the whole prior directory from the backup or reinstall a previously qualified stock version. For recovery across the customized-to-stock migration, restore the preserved app and its matching profile. Never combine old and new scripts, workers or manifests. Preserve any new work separately before recovery. The [historical comparison](../../docs/ALPHATAB-UPGRADES.md#historical-comparison) checks an existing customized reference without loading that code in the stock app.
