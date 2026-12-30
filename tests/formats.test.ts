import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, parseConfig, placement, placements, type Role } from '../src/model.ts';
import { Deck } from '../src/deck.ts';

test('schema 1: a pre-format device keeps its original layout, positions and preferences', () => {
  const legacy = { variant: 'C', positions: { A: 1, B: 0, C: 3, D: 1 }, theme: 'studio',
    step: 2, repeat: true, source: 'pre', ceiling: -5, hold: 250, enabled: ['headphones2','line12'] };
  const restored = { ...legacy, style: 'classic', format: 'original', muteReadout: false };
  assert.deepEqual(parseConfig(legacy), restored);
  assert.deepEqual(parseConfig({ ...legacy, format: '__proto__', muteReadout: 'false' }), restored);
  assert.deepEqual(parseConfig({ ...legacy, muteReadout: 'true' }), restored);
  assert.deepEqual(parseConfig({ ...legacy, muteReadout: true }), { ...restored, muteReadout: true });
  for (const format of ['display', 'meters']) {
    assert.deepEqual(parseConfig({ ...legacy, format }), { ...restored, format });
  }
});

test('34 reserved layouts keep both pairs intact, one complete readout and a non-audio corner', () => {
  let count = 0;
  for (const format of ['display', 'meters'] as const) {
    for (const variant of ['A', 'B', 'C', 'D'] as const) {
      for (const layout of placements(variant, format, false)) {
        const { roles, width, height, sharedBase, readout } = layout;
        assert.equal(roles.length, 15);
        assert.equal(roles[14], 'reserved');
        const required: Role[] = ['mute', 'mono', 'previous', 'next', 'down', 'up', 'reserved'];
        for (const role of required) assert.equal(roles.filter(r => r === role).length, 1);
        for (const [first, second] of [['previous', 'next'], ['down', 'up']] as const) {
          assert.equal(roles.indexOf(first) + 1, roles.indexOf(second));
          assert.notEqual(roles.indexOf(second) % 5, 0);
        }
        const integrated = variant === 'A' && format === 'meters';
        assert.equal(roles.filter(r => r === 'display').length, integrated ? 0 : 1);
        assert.deepEqual(readout.map(i => roles[i]), integrated ? ['previous','next'] : ['display']);
        assert.equal(roles.filter(r => r === 'meter').length, width * height - Number(sharedBase));
        count++;
      }
    }
  }
  assert.equal(count, 34);
});

test('all 51 combined layouts put Mute on one screen and never on an arrow', () => {
  let count = 0;
  let freed = 0;
  for (const format of ['original', 'display', 'meters'] as const) {
    for (const variant of ['A', 'B', 'C', 'D'] as const) {
      for (const [pos, separate] of placements(variant, format, false).entries()) {
        const config = { ...defaults, variant, format, positions: { ...defaults.positions, [variant]: pos } };
        const merged = placement(config);
        const expected = [...separate.roles];
        const mute = expected.indexOf('mute');
        const screen = expected.indexOf('display');
        if (screen !== -1) {
          expected[mute] = 'empty';
          expected[screen] = 'mute';
          freed++;
        }
        assert.deepEqual(merged.roles, expected);
        assert.deepEqual(merged.readout, [screen === -1 ? mute : screen]);
        assert.deepEqual(placement({ ...config, muteReadout: false }), separate);
        count++;
      }
    }
  }
  assert.equal(count, 51);
  assert.equal(freed, 49);
});

test('switching formats preserves selection, interrupts repeat and restores all original roles', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let writes = 0;
  const bridge = { online: true, db: () => -32, mode: () => true, meter: () => null,
    toggle: () => { writes++; return true; }, adjust: () => { writes++; return true; } };
  const deck = new Deck(bridge, { ...defaults, repeat: true, variant: 'A' }, 'headphones2');
  const original = deck.layout;
  deck.press(14); // + in original A
  for (const format of ['display','meters'] as const) {
    deck.configure({ ...deck.config, format });
    t.mock.timers.tick(1000);
    deck.press(14);
    assert.equal(deck.output, 'headphones2');
    assert.equal(deck.view(0).db, -32);
    assert.equal(deck.view(0).mute, true);
  }
  deck.configure({ ...deck.config, format: 'original' });
  assert.deepEqual(deck.layout, original);
  assert.equal(writes, 1);
});
