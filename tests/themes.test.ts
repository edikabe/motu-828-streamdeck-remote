import assert from 'node:assert/strict';
import test from 'node:test';
import { defaults, formats, parseConfig, placements, type Variant, type Format, type View } from '../src/model.ts';
import { renderKey } from '../src/render.ts';
import { themes, panelAccent, type Theme } from '../src/themes.ts';

const ids = Object.keys(themes) as Theme[];
const view: View = {
  output: 'monitors12',
  online: true,
  db: -18,
  mute: false,
  mono: false,
  levels: [1, 0],
  peaks: null,
};

test('stored theme IDs round-trip without changing device preferences; unknown IDs use MOTU', () => {
  const saved = { ...defaults, variant: 'A', format: 'meters', step: 3, enabled: ['headphones1'] };
  for (const theme of ids) {
    assert.deepEqual(parseConfig({ ...saved, theme }), { ...saved, theme });
    assert.match(panelAccent(theme), /^#[a-f0-9]{6}$/);
  }
  for (const theme of ['toString', '__proto__', 'unknown', null, ['studio']]) {
    assert.equal(parseConfig({ theme }).theme, 'motu');
  }
});

test('themes only change colors, preserving key geometry, values and meter thresholds in all formats', () => {
  // Legacy themes use different gradients; compare only the foreground geometry.
  const body = (svg: string) =>
    svg.replace(/^.*?<rect width="100" height="100"[^>]*\/>/, '').replace(/#[a-f0-9]{6}/g, '#');
  const segments = (svg: string) => [...svg.matchAll(/rx="1\.1" fill="(#[a-f0-9]{6})"/g)].map((m) => m[1]);
  const zones = ['accent', 'warn', 'hot', 'dim'] as const;
  for (const format of Object.keys(formats) as Format[]) {
    for (const variant of Object.keys(defaults.positions) as Variant[]) {
      for (const layout of placements(variant, format)) {
        const config = { ...defaults, variant, format };
        layout.roles.forEach((role, i) => {
          const original = renderKey(i, layout, config, view);
          for (const theme of ids) {
            const svg = renderKey(i, layout, { ...config, theme }, view);
            assert.doesNotMatch(svg, /undefined|NaN|null/);
            if (role === 'reserved') assert.equal(svg, original);
            assert.equal(body(svg), body(original));
            if (role === 'meter') {
              const expected = segments(original).map((color) => {
                const zone = zones.find((key) => themes.motu[key] === color);
                assert.ok(zone);
                return themes[theme][zone];
              });
              assert.ok(expected.length);
              assert.deepEqual(segments(svg), expected);
            }
          }
        });
      }
    }
  }
});
