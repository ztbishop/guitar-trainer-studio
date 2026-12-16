// Private state, scores and optional local fixtures are excluded from this qualification.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const assert = require('node:assert/strict');
const trainer = path.resolve(__dirname, '../..');
const vendor = 'assets/vendor/alphatab';
const parse = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const hash = input => crypto.createHash('sha256').update(input).digest('hex');
const files = [
  'alphaTab.js', 'alphaTab.core.mjs', 'alphaTab.worker.mjs', 'alphaTab.worklet.mjs',
  'font/Bravura.eot', 'font/Bravura.otf', 'font/Bravura.svg', 'font/Bravura.woff', 'font/Bravura.woff2',
  'font/Bravura-OFL.txt', 'font/Bravura-OFL-FAQ.txt', 'font/Bravura-FONTLOG.txt',
  'soundfont/sonivox.sf2', 'soundfont/LICENSE', 'soundfont/README.md', 'LICENSE', 'LICENSE.header'
];
const browserChecks = [
  'guide-demos', 'stock-reader', 'practice-workflow', 'lesson-import', 'import-timeline', 'musicxml-repeats', 'library-backup',
  'wait-scroll', 'stock-gp-cues', 'written-bends', 'text-layout', 'note-spacing',
  'tab-doublings', 'track-sounds', 'speed-trainer', 'loop-slider', 'loop-media-repeats',
  'recording-click', 'full-recording', 'audio-sync', 'sync-practice', 'interval',
  'draft-review', 'explanation', 'tie-hold', 'media-review', 'reviewed-pulse',
  'multipart-practice', 'score-display', 'reset', 'pdf-companion'
];

function verify(folder, version, pin) {
  const manifest = parse(path.join(folder, 'vendor-manifest.json'));
  assert.equal(manifest.package, '@coderline/alphatab');
  assert.equal(manifest.version, version);
  assert.equal(manifest.source, 'https://registry.npmjs.org/@coderline/alphatab/-/alphatab-' + version + '.tgz');
  assert.match(manifest.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
  assert.equal(manifest.buildId, hash(manifest.integrity));
  assert.deepEqual(manifest.modifications, {});
  assert.deepEqual(manifest.upstreamFiles, manifest.files);
  assert.deepEqual(Object.keys(manifest.files).sort(), [...files].sort());
  if (pin) {
    assert.equal(pin.version, version);
    assert.equal(pin.integrity, manifest.integrity);
    assert.deepEqual(pin.files, manifest.files);
  }
  for (const file of files) {
    const asset = path.join(folder, file);
    assert(fs.lstatSync(asset).isFile(), 'Expected regular file ' + file);
    assert.equal(hash(fs.readFileSync(asset)), manifest.files[file], 'Stock hash mismatch for ' + file);
  }
  return {version, integrity: manifest.integrity, files: manifest.files};
}

function candidateCopy(root, destination, prepared, record) {
  // An explicit allowlist keeps backups, users' fixtures, tools/.work and VCS data out.
  const code = fs.readdirSync(path.join(root,'tools/alphatab')).filter(name=>!name.startsWith('.')).map(name=>'tools/alphatab/'+name);
  for (const name of [...fs.readdirSync(root), ...code]) {
    if (!['assets', 'js', 'tests', 'docs', 'index.html', 'site.webmanifest', 'version.json',
      'local-web-server.cjs', 'desktop-audiveris.cjs', 'README.md', 'README.html', 'AGENTS.md', 'LICENSE'].includes(name)
      && !name.endsWith('.css') && !name.startsWith('tools/alphatab/')) continue;
    fs.cpSync(path.join(root, name), path.join(destination, name), {
      recursive: true,
      filter: source => {
        const relative = path.relative(root, source).split(path.sep).join('/');
        if (relative === vendor || path.basename(source).startsWith('.')) return false;
        assert(!fs.lstatSync(source).isSymbolicLink(), 'Unexpected symbolic link ' + relative);
        return true;
      }
    });
  }
  fs.cpSync(prepared, path.join(destination, vendor), {recursive: true});
  const pins = path.join(destination, 'tools/alphatab/stock');
  fs.mkdirSync(pins, {recursive: true});
  fs.writeFileSync(path.join(pins, record.version + '.json'), JSON.stringify({...record, qualified: false}));
  verify(path.join(destination, vendor), record.version, record);
}

function main(args) {
  const version = args.shift();
  const install = args[0] === '--install';
  if (install) args.shift();
  const archive = args.length === 2 && args[0] === '--archive' ? path.resolve(args[1]) : null;
  if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version) || (args.length && !archive)) {
    throw Error('Usage: qualify-alphatab.cmd VERSION [--install] [--archive PATH]');
  }
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Use Node 22 or newer.');
  const env = {...process.env};
  for (const key in env) {
    // Windows PowerShell cannot use the calling PowerShell 7 module folders.
    if (key.toLowerCase() === 'psmodulepath') delete env[key];
    if (/^GTS_/i.test(key) && !['GTS_PLAYWRIGHT_MODULE', 'GTS_BROWSER_CHANNEL'].includes(key)) delete env[key];
  }
  if (!env.GTS_PLAYWRIGHT_MODULE) {
    const bundled = path.join(require('node:os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
    env.GTS_PLAYWRIGHT_MODULE = fs.existsSync(bundled) ? bundled : require.resolve('playwright');
  }
  // Some DOM tests import Playwright by package name.
  const playwright = require.resolve(env.GTS_PLAYWRIGHT_MODULE);
  env.NODE_PATH = [path.dirname(path.dirname(playwright)), env.NODE_PATH].filter(Boolean).join(path.delimiter);
  const work = path.join(__dirname, '.work');
  fs.mkdirSync(work, {recursive: true});
  const out = fs.mkdtempSync(path.join(work, 'run-'));
  const trial = path.join(out, 'trial');
  // Keep browser screenshots and test profiles local to this run.
  env.TMP = env.TEMP = out;
  const report = {version, requestedInstall: install, status: 'testing', checks: []};
  const log = () => fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Logs and report:', out);
  function run(name, program, cmd, cwd = trainer) {
    console.log('Checking', name);
    const entry = {name, log: name + '.log', passed: false};
    report.checks.push(entry);
    log();
    const file = path.join(out, entry.log);
    const fd = fs.openSync(file, 'w');
    try {
      const result = spawnSync(program, cmd, {env, cwd, windowsHide: true, stdio: ['ignore', fd, fd], timeout: 900000});
      if (result.error) throw result.error;
      if (result.status !== 0) throw Error(name + ' failed. See ' + file);
      entry.passed = true;
      log();
    } finally { fs.closeSync(fd); }
    return file;
  }
  const ps = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'];
  const update = [...ps, path.join(__dirname, 'update-alphatab.ps1'), '-Version', version];
  try {
    const stageLog = run('prepare', 'powershell.exe', [...update, '-PrepareOnly', ...(archive ? ['-ArchivePath', archive] : [])]);
    const prepared = fs.readFileSync(stageLog, 'utf8').match(/^Staged stock assets: (.+)$/m)?.[1].trim();
    if (!prepared || !/^[0-9a-f]{32}\/package\/dist$/.test(path.relative(work, prepared).split(path.sep).join('/'))) {
      throw Error('Expected a new staging folder under tools/alphatab/.work');
    }
    const pinFile = path.join(__dirname, 'stock', version + '.json');
    const previous = fs.existsSync(pinFile) ? fs.readFileSync(pinFile) : null;
    const record = verify(prepared, version, previous ? parse(pinFile) : null);
    report.candidate = record;
    candidateCopy(trainer, trial, prepared, record);
    // Maintenance makes its own disposable checkout. Avoid nesting it under the copied trial on Windows.
    const maintenance = path.join(__dirname, 'test-updater.ps1');
    run('maintenance', 'powershell.exe', [...ps, maintenance]);
    run('regressions', process.execPath, ['--test', '--test-concurrency=2', 'tests/*.test.js'], trial);
    for (const name of browserChecks) run(name, process.execPath, ['tests/run-' + name + '-browser.cjs'], trial);
    verify(path.join(trial, vendor), version, record);
    verify(prepared, version, record);
    report.status = 'passed checks, no installation';
    if (install) {
      // Re-extract the same archive. The installer verifies the tested hashes again after the swap.
      const candidateArchive = path.resolve(prepared, '../../alphatab.tgz');
      const approved = {version, integrity: record.integrity, qualified: true, files: record.files};
      fs.writeFileSync(pinFile, JSON.stringify(approved, null, 2) + '\n');
      try {
        const installLog = run('install', 'powershell.exe', [...update, '-ArchivePath', candidateArchive]);
        console.log(fs.readFileSync(installLog, 'utf8'));
        report.status = 'installed and verified';
      } catch (err) {
        if (previous) fs.writeFileSync(pinFile, previous);
        else fs.unlinkSync(pinFile);
        throw err;
      }
    }
    console.log(report.status, 'Check the printed score, real recording and hardware before release.');
  } catch (error) {
    report.status = 'failed';
    report.failure = error.message;
    throw error;
  } finally { log(); }
}

module.exports = {verify, candidateCopy, files, browserChecks};
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
