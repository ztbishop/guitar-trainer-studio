// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initEdition} from '../js/app-edition.js?rev=test-build';

test('Help shows the bundled release locally and the module revision on public sites', async t => {
  const nodes = {};
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  globalThis.document = {getElementById: id => nodes[id]};
  globalThis.window = {};
  const get = t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, './version.json');
    assert.equal(options.cache, 'no-store');
    return {ok:true, json:async () => ({version:' test-version '})};
  });
  const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html, /id="app-releases-link" href="https:\/\/github.com\/ztbishop\/guitar-trainer-studio\/releases\/latest"[^>]+>Download latest release</);
  const local = ['localhost','127.0.0.1','[::1]','[fd12::1]','music.local','192.168.10.12','172.31.10.1','10.0.0.2'];
  for (const host of [...local,'ztbishop.github.io','guitartrainerstudio.com','localhost.example.org','10.example.org','172.32.0.1']) {
    window.location = new URL('https://' + host + '/guitar-trainer-studio/');
    const label = nodes['app-version-display'] = {};
    const link = nodes['app-releases-link'] = {textContent:'Download latest release'};
    const details = nodes['app-build-details'] = {hidden:true};
    const build = nodes['app-build-id'] = {};
    await initEdition();
    if (local.includes(host)) {
      assert.equal(label.textContent,'Version: test-version',host);
      assert.equal(link.textContent,'Download latest release');
      assert.equal(details.hidden,true);
    } else {
      assert.equal(label.textContent,'Web edition',host);
      assert.equal(link.textContent,'Download desktop version');
      assert.equal(details.hidden,false);
      assert.equal(build.textContent,'test-build');
    }
  }
  assert.equal(get.mock.callCount(),local.length);
  window.location = new URL('http://localhost:8081/');
  for (const response of [async()=>{throw Error('offline')},async()=>({ok:false}),async()=>({ok:true,json:async()=>({version:42})})]) {
    get.mock.mockImplementation(response);
    await initEdition();
    assert.equal(nodes['app-version-display'].textContent,'Local edition');
  }
});
