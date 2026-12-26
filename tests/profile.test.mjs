import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { profile } from '../scripts/profile.mjs';

test('exported profile links one editable 5 × 3 page to the manifest action', () => {
  const manifest = JSON.parse(readFileSync('com.edikabe.motu828.sdPlugin/manifest.json', 'utf8'));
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
    assert.deepEqual(tile.Settings, {});
  }
  assert.equal(manifest.Profiles[0].Readonly, false);
  assert.equal(manifest.Profiles[0].DontAutoSwitchWhenInstalled, true);
});
