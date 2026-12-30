import assert from 'node:assert/strict';
import test from 'node:test';
import { defaults, formats, parseConfig, placement, placements, styles, type Style, type Variant, type Format, type View } from '../src/model.ts';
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

// WCAG relative luminance of the actual SVG colors, after palette overrides.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('the output name stays legible on both ends of the readout gradient, including Mute', () => {
  for (const muteReadout of [true, false]) {
    const layout = placement({ ...defaults, muteReadout });
    for (const theme of ids) {
      for (const style of Object.keys(styles) as Style[]) {
        const config = { ...defaults, muteReadout, theme, style };
        for (const mute of [false, true]) {
          const svg = renderKey(layout.readout[0], layout, config, { ...view, mute });
          const label = svg.match(/<text [^>]*fill="(#[a-f0-9]{6})"[^>]*>MONITOR<\/text>/);
          const background = [...svg.matchAll(/(?:stop-color|<rect width="100" height="100" fill)="(#[a-f0-9]{6})"/g)];
          assert.ok(label && background.length);
          const ink = luminance(label[1]);
          for (const [, color] of background) {
            const bg = luminance(color);
            const contrast = (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05);
            assert.ok(contrast >= 4.5, `${theme}/${style} mute=${mute}: ${label[1]} on ${color} = ${contrast.toFixed(2)}:1`);
          }
        }
      }
    }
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
