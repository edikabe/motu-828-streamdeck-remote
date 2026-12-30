import assert from 'node:assert/strict';
import test from 'node:test';
import { defaults, placements, type Config, type Role, type View } from '../src/model.ts';
import { renderKey } from '../src/render.ts';

const view: View = { output: 'monitors12', online: true, db: -18, mute: false, mono: false, levels: [1, 0], peaks: null };
const dim = '#183336';
const bulbs = (svg: string) => [...svg.matchAll(/<rect [^>]*rx="1\.1" fill="(#[\da-f]+)"/g)].map(m => m[1]);

function key(role: Role, state: Partial<View> = {}, options: Partial<Config> = {}) {
  const config: Config = { ...defaults, variant: 'C', ...options };
  const layout = placements('C', config.format, config.muteReadout)[2];
  return renderKey(layout.roles.indexOf(role), layout, config, { ...view, ...state });
}

test('all 17 placements render standalone keys, left full scale and right silent', () => {
  let count = 0;
  for (const variant of ['A', 'B', 'C', 'D'] as const) {
    for (const layout of placements(variant)) {
      count++;
      layout.roles.forEach((role, i) => {
        const svg = renderKey(i, layout, { ...defaults, variant }, view);
        assert.match(svg, /^<svg [^>]*width="144" height="144" viewBox="0 0 100 100".*<\/svg>$/);
        assert.doesNotMatch(svg, /undefined|NaN|null|href=/);
        if (role !== 'meter') return;
        const colors = bulbs(svg);
        const shared = layout.width === 1;
        const left = variant === 'A' ? i < 5 : i % 5 === layout.col;
        assert.equal(colors.length, variant === 'A' ? 8 : shared ? 24 : 12);
        colors.forEach((color, j) => assert.equal(color !== dim, shared ? j < 12 : left));
      });
    }
  }
  assert.equal(count, 17);
});

test('signal spans keys in order; a held peak lights just one segment', () => {
  for (const variant of ['A', 'B', 'D'] as const) {
    const layout = placements(variant)[0];
    const state: View = { ...view, levels: [.5, 0], peaks: [1, 0] };
    const bars = layout.roles.flatMap((role, i) => role === 'meter'
      ? [bulbs(renderKey(i, layout, { ...defaults, variant }, state))] : []);
    const lit = bars.map(bar => bar.filter(c => c !== dim).length);
    assert.deepEqual(lit, variant === 'A' ? [8, 8, 0, 1, 0, 0, 0, 0] : variant === 'B' ? [1, 0, 12, 0] : [1, 0, 6, 0, 12, 0]);
    assert.equal(bars[variant === 'A' ? 3 : 0].at(-1), '#f3f8fa');
  }
});

test('ceiling changes both graduations and warning zones, not the normalized sample', () => {
  const layout = placements('D')[2];
  const svg = renderKey(2, layout, { ...defaults, ceiling: -30 }, view);
  assert.match(svg, />−30<\/text>/);
  assert.deepEqual(bulbs(svg), [...Array(4).fill('#ffb447'), ...Array(8).fill('#ff6556'), ...Array(12).fill(dim)]);
  assert.match(key('meter', {}, { theme: 'studio' }), /#ffcd72/);
  assert.match(key('meter', {}, { theme: 'mono' }), /#ececec/);
});

test('missing frames and unavailable meters are not silence', () => {
  assert.match(key('meter', { output: 'headphones1', levels: null }), /SANS TRAME/);
  assert.match(key('meter', { output: 'line12', levels: null }), /VU N\/D/);
  assert.deepEqual(bulbs(key('meter', { levels: [0, 0] })), Array(24).fill(dim));
  assert.deepEqual(bulbs(key('meter', { online: false })), []);
});

test('gain, mute, mono, unknown state and single-output controls are independent', () => {
  const separate = (state: Partial<View>) => key('display', state, { muteReadout: false });
  assert.match(separate({ mute: true }), />−18<.*>MUTE</);
  assert.match(separate({ db: -100 }), />−∞<.*>dB</);
  assert.match(separate({ db: 0, mono: true }), />0<.*>dB · MONO</);
  assert.match(separate({ online: false }), />—<.*>HORS LIGNE</);
  assert.match(separate({ db: null }), />—</);
  assert.match(key('mute', { mute: true }, { muteReadout: false }), /#ffac55/);
  assert.doesNotMatch(key('mute', { mute: null }, { muteReadout: false }), /#42d89e/);
  assert.doesNotMatch(key('mono', { output: 'headphones2' }), /#42d89e/);
  assert.notEqual(key('next'), key('next', {}, { enabled: ['monitors12'] }));
});

test('the clickable screen only replaces the readout during brief speaker feedback', () => {
  assert.match(key('mute'), />MONITOR<.*>−18<.*>dB</);
  assert.match(key('mute', { mute: true, output: 'headphones1' }), />PHONES 1<.*>−18<.*>MUTE</);
  assert.match(key('mute', { mute: true, muteFeedback: 'speaker' }), /M61 39L83 61M83 39L61 61/);
  assert.match(key('mute', { mute: false, muteFeedback: 'speaker' }), /M60 39Q71 50 60 61/);
  assert.match(key('mute', { mute: null, muteFeedback: 'speaker' }), />MONITOR<.*>−18<.*>MUTE \?</);
  assert.match(key('mute', { online: false, muteFeedback: 'speaker' }), />MONITOR<.*>—<.*>HORS LIGNE</);
  assert.doesNotMatch(key('mute', { output: 'line910', mono: true }), /MONO/);
});

test('14-key formats maintain separate channels including three-key rows and shared base', () => {
  for (const format of ['display','meters'] as const) {
    for (const variant of ['A','B','C','D'] as const) {
      for (const layout of placements(variant, format)) {
        for (const [i, role] of layout.roles.entries()) {
          const svg = renderKey(i, layout, { ...defaults, variant, format }, view);
          assert.doesNotMatch(svg, /undefined|NaN|null|href=/);
          if (i === 14) assert.match(svg, />LIBRE</);
          if (role !== 'meter') continue;
          const colors = bulbs(svg);
          const shared = layout.width === 1 || (layout.sharedBase && i === 13);
          const left = variant === 'A' ? i < 5 : i % 5 === layout.col;
          assert.equal(colors.length, variant === 'A' ? (format === 'display' ? 10 : 8) : shared ? 24 : 12);
          colors.forEach((color, j) => assert.equal(color !== dim, shared ? j < 12 : left));
        }
      }
    }
  }
  const right = placements('D','meters')[4];
  assert.equal(right.sharedBase, true);
  const signal: View = { ...view, levels: [0, .5], peaks: [0, 1] };
  const lit = [3,4,8,9,13].map(i => bulbs(renderKey(i, right, { ...defaults, format: 'meters' }, signal))
    .filter(color => color !== dim).length);
  assert.deepEqual(lit, [0,1,0,6,12]);
});

test('integrated readout presents output and volume on the arrows even with a single enabled output', () => {
  const layout = placements('A','meters',false)[1];
  const render = (i: number, patch: Partial<View>) => renderKey(i, layout,
    { ...defaults, format: 'meters', variant: 'A', muteReadout: false, enabled: ['headphones2'] }, { ...view, output: 'headphones2', ...patch });
  assert.match(render(10, {}), />PHONES 2</);
  assert.match(render(11, {}), />−18 dB</);
  assert.match(render(11, { db: -100 }), />−∞ dB</);
  assert.match(render(11, { db: null }), />—</);
  assert.match(render(11, { online: false }), />HORS LIGNE</);
});
