import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaults,
  formats,
  parseConfig,
  placements,
  styles,
  variants,
  type Format,
  type Style,
  type Variant,
  type View,
} from '../src/model.ts';
import { themes, type Theme } from '../src/themes.ts';
import { renderKey } from '../src/render.ts';

const sample: View = {
  output: 'monitors12',
  db: -18,
  online: true,
  mute: false,
  mono: false,
  levels: [0.62, 0.92],
  peaks: [0.79, 1],
  time: 12,
  history: [
    [null, 0.48, 0.62],
    [null, 0.72, 0.92],
  ],
};
const styleIds = Object.keys(styles) as Style[];
const themeIds = Object.keys(themes) as Theme[];

test('all styles and palettes round-trip on the 51 layouts; every SVG is self-contained', () => {
  assert.equal(themeIds.length, 14);
  assert.equal(styleIds.length, 16);
  let count = 0;
  for (const style of styleIds)
    for (const theme of themeIds) {
      for (const format of Object.keys(formats) as Format[])
        for (const variant of Object.keys(variants) as Variant[]) {
          for (const [pos, layout] of placements(variant, format).entries()) {
            const config = {
              ...defaults,
              variant,
              format,
              theme,
              style,
              positions: { ...defaults.positions, [variant]: pos },
            };
            assert.deepEqual(parseConfig(config), config);
            layout.roles.forEach((role, i) => {
              const svg = renderKey(i, layout, config, sample);
              assert.match(svg, /^<svg .*<\/svg>$/);
              assert.doesNotMatch(svg, /NaN|undefined|Infinity|null|href=|<script/);
              if (role === 'reserved') assert.match(svg, />LIBRE</);
            });
            count++;
          }
        }
    }
  assert.equal(count, 11424);
});

test('a missing signal never draws synthetic meters, including scrolling styles', () => {
  const layout = placements('D')[4];
  for (const style of styleIds) {
    for (const [changes, text] of [
      [{ online: false }, 'SANS TRAME'],
      [{ levels: null }, 'SANS TRAME'],
      [{ output: 'line34' }, 'VU N/D'],
    ] as const) {
      const svg = renderKey(3, layout, { ...defaults, style }, { ...sample, ...changes });
      assert.ok(svg.includes(text), style);
      assert.doesNotMatch(svg, /<path|<circle|clipPath/);
    }
  }
  for (const style of [null, 'constructor', '__proto__', ['trace']])
    assert.equal(parseConfig({ style }).style, 'classic');
});

test('Régie never moves the LEDs; it changes only their colors, including a held peak', () => {
  const layout = placements('D')[4];
  const draw = (level: number, peak: number) =>
    renderKey(13, layout, { ...defaults, style: 'console' }, { ...sample, levels: [level, 0], peaks: [peak, 0] });
  const idle = draw(0, 0),
    held = draw(0.1, 0.25);
  const geometry = (s: string) => s.replace(/#[a-f0-9]{6}/g, '#');
  assert.equal(geometry(idle), geometry(held));
  assert.equal(geometry(idle), geometry(draw(1, 1)));
  assert.equal((held.match(/<rect [^>]*fill="#52f5df"/g) ?? []).length, 3);
  assert.equal((held.match(/<rect [^>]*fill="#f3f8fa"/g) ?? []).length, 1);
});

test('the dial and numeric styles respect the visual ceiling independently of the volume', () => {
  const layout = placements('D')[4];
  for (const style of ['orbit', 'swiss'] as const) {
    const config = { ...defaults, style, ceiling: -20 };
    const view: View = { ...sample, levels: [1, 0] };
    assert.match(renderKey(3, layout, config, view), />−20</);
    assert.match(renderKey(10, layout, config, view), />−18</);
  }
});
