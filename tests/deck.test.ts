import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Deck, fraction } from '../src/deck.ts';
import { defaults, ids, parseConfig, placements, type Output, type Role, type Variant } from '../src/model.ts';
import type { Meter } from '../src/remote.ts';

function mock() {
  const commands: unknown[] = [];
  const bridge = {
    online: true, db: (): number | null => -20, mode: () => false, meter: (): Meter | null => [100, 0],
    toggle: () => { commands.push('mode'); return true; },
    adjust: (output: Output, amount: number) => { commands.push([output, amount]); return true; },
  };
  return { commands, bridge, deck: new Deck(bridge, { ...defaults, repeat: true }) };
}

test('all 17 layouts have disjoint controls and meters, with adjacent pairs', () => {
  let count = 0;
  for (const variant of ['A', 'B', 'C', 'D'] as Variant[]) {
    for (const p of placements(variant)) {
      count++;
      const roles: Role[] = ['mute','mono','display','previous','next','down','up'];
      for (const role of roles) assert.equal(p.roles.filter(r => r === role).length, 1);
      assert.equal(p.roles.length, 15);
      for (const [a, b] of [['previous', 'next'], ['down', 'up']] as const) {
        assert.equal(p.roles.indexOf(a) + 1, p.roles.indexOf(b));
        assert.notEqual(p.roles.indexOf(b) % 5, 0);
      }
      assert.equal(p.roles.filter(r => r === 'meter').length, p.width * p.height);
    }
  }
  assert.equal(count, 17);
});

test('untrusted settings cannot invent output IDs, unsafe steps, positions or enabled repeats', () => {
  const config = parseConfig({ variant: '__proto__', positions: { A: 2, B: -1, D: 3.1 }, step: -43, repeat: 'true', enabled: ['other'], hold: 100000 });
  assert.deepEqual(config, defaults);
  assert.deepEqual(parseConfig({ enabled: ['line12','line12','fake'] }).enabled, ['line12']);
});

test('output changes, reconfiguration, key-up and disconnect cancel holds; a stuck key cannot go to full level', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { deck, commands } = mock();
  const press = (role: Role) => deck.press(deck.layout.roles.indexOf(role));
  press('down');
  press('previous');
  assert.equal(deck.output, ids.at(-1));
  t.mock.timers.tick(1000);
  assert.deepEqual(commands, [['monitors12', -1]]);
  press('up');
  deck.configure({ ...defaults, enabled: ['headphones2'], repeat: true, step: 3 });
  t.mock.timers.tick(1000);
  assert.deepEqual(commands.at(-1), ['line910', 1]);
  assert.equal(commands.length, 2);
  press('down');
  deck.cancel();
  t.mock.timers.tick(500);
  assert.equal(commands.length, 3);
  press('up');
  for (let i=0; i<10; i++) t.mock.timers.tick(500);
  assert.deepEqual(commands.slice(3), [['headphones2', 3], ['headphones2', 3]]);
});

test('pre/post levels, unknowns, silence, attenuation and peak hold', () => {
  const { deck, bridge } = mock();
  assert.equal(fraction(0, 0, 0), 0);
  assert.deepEqual(deck.view(0).levels, [2/3, 0]);
  bridge.meter = () => [0, 0];
  assert.deepEqual(deck.view(450).peaks, [2/3, 0]);
  assert.deepEqual(deck.view(2000).peaks, [0, 0]);
  bridge.db = () => null;
  assert.equal(deck.view(2050).levels, null);
  deck.configure({ ...defaults, source: 'pre' });
  bridge.meter = () => [100, 0];
  assert.deepEqual(deck.view(2100).levels, [1, 0]);
  bridge.meter = () => null;
  assert.equal(deck.view(2200).peaks, null);
});
