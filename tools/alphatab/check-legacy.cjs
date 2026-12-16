// Historical regression command. Requires the preserved customized 1.9.0 checkout.
'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const archive = require('./legacy-hashes.json');
const stock = require('./stock/1.9.0.json');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const textDigest = file => digest(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'));

function verifyReference(root) {
  const expected = {...stock.files};
  for (const [file, revision] of Object.entries(archive.versions['1.9.0'])) {
    assert.equal(expected[file], revision.upstream);
    expected[file] = revision.patched;
  }
  for (const [file, hash] of Object.entries(expected)) {
    const source = path.join(root, 'assets/vendor/alphatab', file);
    assert.equal(digest(fs.readFileSync(source)), hash, 'Expected preserved customized 1.9.0 file ' + file);
  }
  for (const [test, hash] of Object.entries(archive.tests)) {
    const fixture = path.join(__dirname, '../../tests', test.replace(/\.test\.js$/, '.legacy.js'));
    assert.equal(textDigest(fixture), hash, 'Archived source changed for ' + test);
    assert.equal(textDigest(path.join(root, 'tests', test)), hash, 'Reference source changed for ' + test);
  }
}

function run(root, args) {
  const env = {...process.env, NODE_DISABLE_COMPILE_CACHE: '1'};
  for (const key in env) {
    if (/^GTS_/i.test(key) && !['GTS_PLAYWRIGHT_MODULE', 'GTS_BROWSER_CHANNEL'].includes(key)) delete env[key];
  }
  const result = spawnSync(process.execPath, args, {cwd: root, env, stdio: 'inherit', windowsHide: true});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('Customized reference regression failed.');
}

module.exports = {verifyReference};
if (require.main === module) {
  if (process.argv.length !== 3) throw Error('Specify the preserved customized Trainer folder.');
  const root = path.resolve(process.argv[2]);
  verifyReference(root);
  run(root, ['--test', '--test-reporter=tap', ...Object.keys(archive.tests).map(file => 'tests/' + file)]);
  run(root, [path.join(__dirname, '../../tests/run-right-hand-tap-browser.cjs'), root]);
}
