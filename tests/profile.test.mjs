import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { profile } from '../scripts/profile.mjs';

test('exported profile links one editable 5 × 3 page to the manifest action', () => {
  const manifest = JSON.parse(readFileSync('net.edikabe.motu828.sdPlugin/manifest.json', 'utf8'));
  const files = unzipSync(profile(manifest));
  const read = path => JSON.parse(strFromU8(files[path]));
  const root = Object.keys(files).find(key => key.endsWith('.sdProfile/manifest.json'));
  const { Device, Pages } = read(root);
  assert.equal(Device.UUID, '');
  assert.equal(read('package.json').DeviceModel, Device.Model);
  assert.deepEqual(read('package.json').RequiredPlugins, [manifest.UUID]);
  assert.deepEqual(Pages.Pages, [Pages.Current]);
  const page = id => read(root.replace('manifest.json', `Profiles/${id.toUpperCase()}/manifest.json`)).Controllers[0];
  const { Type, Actions } = page(Pages.Current);
  assert.equal(Type, 'Keypad');
  assert.deepEqual(page(Pages.Default).Actions, {});
  assert.equal(Object.keys(Actions).length, 15);
  assert.equal(new Set(Object.values(Actions).map(a => a.ActionID)).size, 15);
  for (let i = 0; i < 15; i++) {
    const tile = Actions[`${i % 5},${Math.floor(i / 5)}`];
    assert.equal(tile.UUID, manifest.Actions[0].UUID);
    assert.equal(tile.Plugin.UUID, manifest.UUID);
    assert.equal(tile.Plugin.Version, manifest.Version);
    assert.deepEqual(tile.Settings, {});
  }
  assert.equal(manifest.Profiles[0].Readonly, false);
  assert.equal(manifest.Profiles[0].DontAutoSwitchWhenInstalled, true);
});

test('net.edikabe installer and Studio profile have a distinct identity and do not switch profiles', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  const manifest = JSON.parse(readFileSync(`${pkg.name}.sdPlugin/manifest.json`, 'utf8'));
  assert.equal(pkg.name, 'net.edikabe.motu828');
  assert.equal(manifest.UUID, pkg.name);
  assert.equal(manifest.Actions[0].UUID, `${pkg.name}.tile`);
  assert.ok(Number.isSafeInteger(pkg.streamDeckBuild) && pkg.streamDeckBuild >= 0);
  assert.equal(manifest.Version, `${pkg.version}.${pkg.streamDeckBuild}`);
  for(const entry of [lock,lock.packages['']]){
    assert.equal(entry.name, pkg.name);
    assert.equal(entry.version, pkg.version);
  }
  const files=unzipSync(profile(manifest));
  const root = Object.keys(files).find(key=>key.endsWith('.sdProfile/manifest.json'));
  assert.equal(JSON.parse(strFromU8(files[root])).Name,'MOTU 828 Studio');
  assert.ok(!root.includes('03FA0EF8-6FFE-430E-BB73-D1A5E8B45103'));
  for(const file of Object.values(files))assert.doesNotMatch(strFromU8(file),/com\.edikabe\.motu828|b728de20-92ba-4f66/);
  assert.equal(manifest.Profiles[0].DontAutoSwitchWhenInstalled,true);
});
