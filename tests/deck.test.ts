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

test('all 17 separate-screen layouts have disjoint controls and meters, with adjacent pairs', () => {
  let count = 0;
  for (const variant of ['A', 'B', 'C', 'D'] as Variant[]) {
    for (const p of placements(variant, 'original', false)) {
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
  assert.deepEqual(config, { ...defaults, muteReadout: false });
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

function muteDeck() {
  const commands: [Output, string][] = [];
  let mute: boolean | null = false;
  const bridge = {
    online: true, db: () => -32, mode: () => mute, meter: () => null, adjust: () => false,
    toggle(output: Output, mode: string) {
      commands.push([output, mode]);
      mute = null;
      return true;
    },
  };
  const deck = new Deck(bridge, { ...defaults, repeat: true }, 'headphones1');
  return { deck, bridge, commands, screen: deck.layout.readout[0], publish(value: boolean | null) { mute = value; } };
}

test('press sends once, release keeps feedback, both directions flash 500 ms from the matching mode', () => {
  const { deck, screen, publish, commands } = muteDeck();
  assert.equal(deck.press(screen, 10), true);
  assert.deepEqual(commands, [['headphones1', 'mute']]);
  deck.release();
  assert.equal(deck.view(11).muteFeedback, 'waiting');
  assert.equal(deck.press(screen, 12), false);
  assert.equal(deck.view(160).muteFeedback, undefined);
  publish(true);
  assert.equal(deck.view(250).muteFeedback, 'speaker');
  assert.equal(deck.view(749).muteFeedback, 'speaker');
  assert.equal(deck.view(750).muteFeedback, undefined);
  assert.equal(deck.view(751).mute, true);
  assert.equal(deck.press(screen, 1000), true);
  publish(false);
  assert.equal(deck.view(1010).muteFeedback, 'speaker');
  assert.equal(deck.view(1509).muteFeedback, 'speaker');
  assert.equal(deck.view(1510).muteFeedback, undefined);
  assert.equal(deck.view(1510).mute, false);
  assert.deepEqual(commands, [['headphones1', 'mute'], ['headphones1', 'mute']]);
});

test('refusal, timeout, external changes and interruptions never show a stale speaker', () => {
  const { deck, screen, publish, bridge, commands } = muteDeck();
  publish(null);
  assert.equal(deck.press(screen, 0), false);
  assert.deepEqual(commands, []);
  publish(false);
  const toggle = bridge.toggle;
  bridge.toggle = () => false;
  assert.equal(deck.press(screen, 1), false);
  publish(true);
  assert.equal(deck.view(2).muteFeedback, undefined);
  bridge.toggle = toggle;
  deck.press(screen, 3);
  publish(false);
  assert.equal(deck.view(3003).muteFeedback, undefined);
  deck.press(screen, 3100);
  publish(false); // opposite of the requested state
  assert.equal(deck.view(3110).muteFeedback, undefined);
  publish(true);
  assert.equal(deck.view(3120).muteFeedback, undefined);
  for (const interrupt of [
    () => deck.cancel(),
    () => deck.configure(deck.config),
    () => deck.press(deck.layout.roles.indexOf('next'), 4020),
    () => { bridge.online = false; deck.view(4020); bridge.online = true; },
    () => { publish(null); deck.view(4020); publish(true); },
  ]) {
    publish(false);
    assert.ok(deck.press(screen, 4000));
    publish(true);
    assert.equal(deck.view(4010).muteFeedback, 'speaker');
    interrupt();
    assert.equal(deck.view(4030).muteFeedback, undefined);
  }
});

test('a second accepted press replaces the first icon and restarts its clock', () => {
  const { deck, screen, publish } = muteDeck();
  deck.press(screen, 0);
  publish(true);
  assert.equal(deck.view(10).muteFeedback, 'speaker');
  deck.press(screen, 200);
  publish(false);
  assert.equal(deck.view(210).muteFeedback, 'speaker');
  assert.equal(deck.view(709).muteFeedback, 'speaker');
  assert.equal(deck.view(710).muteFeedback, undefined);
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

test('history uses a bounded 4-second clock and never carries across outputs, signal loss or reconfiguration', () => {
  const { deck, bridge, commands } = mock();
  deck.configure({ ...defaults, style: 'trace' });
  for(let i=0;i<60;i++)deck.view(80*i);
  const full=deck.view(4800).history!;
  assert.equal(full[0].length,51);
  assert.ok(full[0].every(x=>x===2/3));
  assert.deepEqual(deck.view(4960).history![0].slice(-3),[2/3,null,2/3]);
  deck.press(deck.layout.roles.indexOf('next'));
  assert.ok(deck.view(5040).history![0].slice(0,-1).every(x=>x===null));
  bridge.meter=()=>null;
  assert.equal(deck.view(5120).history,undefined);
  bridge.meter=()=>[0,0];
  assert.deepEqual(deck.view(5200).history![0].slice(-2),[null,0]);
  deck.configure({...defaults,style:'wake'});
  assert.deepEqual(deck.view(5280).history![0].slice(-2),[null,0]);
  assert.deepEqual(commands,[]);
});
