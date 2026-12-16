import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import maintenance from '../tools/alphatab/qualify-alphatab.cjs';
import legacy from '../tools/alphatab/check-legacy.cjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const tool = path.join(root, 'tools/alphatab');
const vendor = path.join(root, 'assets/vendor/alphatab');
const load = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const manifest = load(path.join(vendor, 'vendor-manifest.json'));
const record = load(path.join(tool, 'stock', manifest.version + '.json'));

test('every runtime, worker and notice matches the exact stock record', () => {
  assert.equal(maintenance.files.length, 17);
  const checked = maintenance.verify(vendor, manifest.version, record);
  assert.equal(checked.integrity, record.integrity);
  assert.equal(typeof record.qualified, 'boolean');
  assert.throws(() => maintenance.verify(vendor, manifest.version, {...record, integrity:'different package'}));
  assert.throws(() => maintenance.verify(vendor, manifest.version, {...record, files:{...record.files,'alphaTab.js':'modified'}}));
  assert.throws(() => legacy.verifyReference(root), /Expected preserved customized/);
});

test('qualification uses bundled Trainer tests and no vendor source transformations', () => {
  const command = fs.readFileSync(path.join(tool, 'qualify-alphatab.cmd'), 'utf8');
  assert.match(command, /%~dp0qualify-alphatab\.cjs/);
  const source = ['qualify-alphatab.cjs','update-alphatab.ps1','qualify-alphatab.cmd']
    .map(file => fs.readFileSync(path.join(tool, file), 'utf8')).join('\n');
  assert.doesNotMatch(source,/GTS_BRIDGE|Get-LocalAlphaTabPlan|Invoke-LocalAlphaTabPatches|local-patches\.ps1|patches\.json|git apply/i);
  for (const name of maintenance.browserChecks) {
    assert(fs.statSync(path.join(root, 'tests', 'run-' + name + '-browser.cjs')).isFile(), name);
  }
});

test('retired reader fixtures are intact and excluded from the stock package', () => {
  const archive = load(path.join(tool, 'legacy-hashes.json'));
  assert.equal(Object.keys(archive.tests).length, 32);
  for (const [name, expected] of Object.entries(archive.tests)) {
    const file = path.join(root, 'tests', name.replace(/\.test\.js$/, '.legacy.js'));
    const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    assert.equal(crypto.createHash('sha256').update(text).digest('hex'), expected, name);
  }
});
