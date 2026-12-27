import { themes, type Palette } from './themes.ts';
import type { Config, Placement, View } from './model.ts';
import { text, path, db, disc, box, alpha, polygon, digits, typography, strokeBox } from './svg.ts';

type Signal = {
  levels: [number, number];
  peaks: [number, number];
  history: NonNullable<View['history']>;
  time: number;
};
function meterScale(c: Config, p: Palette) {
  // The selected ceiling changes the scale and the last 18/6 dB warning zones.
  const range = 60 + c.ceiling;
  const warn = 1 - 18 / range,
    hot = 1 - 6 / range;
  const zones: [number, number, string][] = [
    [0, warn, p.accent],
    [warn, hot, p.warn],
    [hot, 1, p.hot],
  ];
  const tone = (fraction: number) => (fraction >= hot ? p.hot : fraction >= warn ? p.warn : p.accent);
  const scale = (fraction: number) => db(Math.round(-60 + fraction * range));
  // Zero on the normalized scale can be a signal below the display floor.
  const value = (fraction: number) => (fraction <= 0 ? '≤−60' : scale(fraction));
  return { range, warn, hot, zones, tone, scale, value };
}
function needle(p: Palette, v: number, ch: string, tone: (v: number) => string) {
  const pos = (n: number, r: number) => [50 + Math.sin((n - 0.5) * 1.78) * r, 74 - Math.cos((n - 0.5) * 1.78) * r];
  let svg = '';
  for (let i = 0; i <= 20; i++) {
    const [x, y] = pos(i / 20, 52),
      [a, b] = pos(i / 20, i % 5 ? 47 : 41);
    svg += path(`M${x} ${y}L${a} ${b}`, tone(i / 20) === p.accent ? p.ink : tone(i / 20), i % 5 ? 1.6 : 2.8);
  }
  const [a, b] = pos(v, 44);
  return (
    svg +
    path(`M50 74L${a} ${b}`, p.accent, 3.8) +
    disc(50, 74, 6, p.ink) +
    disc(50, 74, 3, p.dim) +
    text(50, 16, ch, 14, p.ink) +
    text(15, 61, '−', 15, p.secondary) +
    text(85, 61, '+', 15, p.secondary) +
    text(50, 93, 'VU', 11, p.secondary)
  );
}
function studioMeters(i: number, l: Placement, c: Config, v: Signal, p: Palette) {
  const row = Math.floor(i / 5) - l.row,
    col = (i % 5) - l.col,
    h = l.width >= 3,
    n = h ? l.width : l.height,
    j = h ? col : n - 1 - row;
  const shared = l.width === 1 || (l.sharedBase && row === 2),
    channel = h ? row : col;
  const norm = (t: number) => Math.max(0, Math.min(1, t * n - j));
  const { tone, scale, value, zones: parts } = meterScale(c, p);
  const top = !row && !h;
  return (shared ? [0, 1] : [channel])
    .map((ch) => {
      const name = ch ? 'R' : 'L',
        f = v.levels[ch],
        peak = v.peaks[ch],
        peakIn = peak * n > j && peak * n <= j + 1;
      const x = shared ? 28 + 44 * ch : 50,
        w = shared ? 34 : 74,
        lo = top ? 23 : 6,
        hi = 94,
        H = hi - lo;
      const y = (a: number) => hi - a * H,
        heading = top ? typography(x, 17, name, 16, p.ink, 700) : '';

      const drawZones = (shape: (a: number, b: number, color: string) => string) =>
        parts
          .map(([a, b, color]) => {
            const start = norm(a),
              end = norm(Math.min(b, f));
            return end > start ? shape(start, end, color) : '';
          })
          .join('');
      if (c.style === 'swiss') {
        const title = value(f);
        if (h) {
          return (
            typography(10, 27, col === 0 ? name : scale(j / n), 16, p.secondary, 600, 'start') +
            typography(90, 27, col === n - 1 ? title : scale((j + 1) / n), 19, p.ink, 700, 'end') +
            box(9, 40, 82, 42, p.dim, 0) +
            drawZones((a, b, clr) => box(9 + 82 * a, 40, 82 * (b - a), 42, clr, 0)) +
            (peakIn ? box(8 + 82 * norm(peak), 36, 2, 50, p.ink, 0) : '')
          );
        }
        const left = shared ? x - 17 : 11,
          bw = shared ? 10 : 17;
        const bar = (a: number, b: number, color: string) => box(left, 94 - 88 * b, bw, (b - a) * 88, color, 0);
        let s =
          bar(0, 1, p.dim) +
          drawZones(bar) +
          (peakIn ? box(left - 2, 93 - 88 * norm(peak), bw + 4, 2, p.ink, 0) : '');
        if (shared)
          return (
            s +
            typography(x + 10, 25, top ? name : scale((j + 1) / n), top ? 18 : 11, p.ink, 650) +
            typography(x + 10, 86, scale(j / n), 10, p.secondary)
          );
        if (top)
          return (
            s +
            typography(37, 44, name, 46, p.ink, 750, 'start', -2) +
            typography(37, 86, title, title.length > 3 ? 23 : 31, p.accent, 650, 'start', -1.6)
          );
        return (
          s +
          typography(38, 28, scale((j + 1) / n), 20, p.ink, 650, 'start', -0.8) +
          path('M39 49H55', p.secondary, 2) +
          typography(38, 89, scale(j / n), 16, p.secondary, 500, 'start')
        );
      }
      if (c.style === 'console') {
        // Fixed LED positions: only their illumination changes. No moving control.
        const segments = 10,
          total = n * segments,
          active = Math.round(f * total),
          held = Math.round(peak * total) - 1;
        const left = shared ? x - 12 : ch ? 12 : 65,
          width = shared ? 24 : 23;
        const start = shared && top ? 24 : 9,
          step = (91 - start) / segments;
        let s = h
          ? strokeBox(6, 30, 88, 36, 5, p.tick, 1.3)
          : strokeBox(left - 4, start - 3, width + 8, 97 - start, 5, p.tick, 1.3);
        for (let z = 0; z < segments; z++) {
          const slot = j * segments + z,
            q = (slot + 0.5) / total;
          const color = slot < active ? tone(q) : slot === held ? p.ink : p.dim;
          s += h
            ? box(10 + z * 8.15, 34, 6.6, 28, color, 1)
            : box(left, 91 - (z + 1) * step + 0.8, width, step - 1.6, color, 1);
        }
        if (h)
          return (
            s +
            typography(10, 21, col === 0 ? name : 'dB', 14, p.ink, 700, 'start') +
            typography(90, 21, scale((j + 1) / n), 14, p.secondary, 600, 'end') +
            path('M10 73v9 M30 73v5 M50 73v9 M70 73v5 M90 73v9', p.tick, 1.7)
          );
        if (shared) return s + heading;
        const side = ch ? 1 : -1,
          base = ch ? 43 : 57,
          tx = ch ? 76 : 24;
        const ticks = [0, 0.25, 0.5, 0.75, 1]
          .map((a, t) =>
            path(`M${base} ${91 - 82 * a}h${side * (t % 2 ? 5 : 10)}`, t % 2 ? p.tick : p.secondary, 1.8),
          )
          .join('');
        return (
          s +
          ticks +
          typography(tx, 23, top ? name : scale((j + 1) / n), top ? 21 : 15, p.ink, 700) +
          typography(tx, 55, scale((j + 0.5) / n), 13, p.secondary, 500) +
          typography(tx, 88, scale(j / n), 13, p.secondary, 500)
        );
      }
      if (c.style === 'prism') {
        const width = (t: number) => w * (0.18 + (0.82 * (j + t)) / n),
          edge = ch === 0 ? x + w / 2 : x - w / 2,
          dir = ch === 0 ? -1 : 1;
        const xy = (u: number, a: number) => (h ? `${7 + 86 * a},${100 - u}` : `${u},${y(a)}`);
        const wedge = (a: number, b: number, clr: string) =>
          polygon(
            `M${xy(edge, a)}L${xy(edge + dir * width(a), a)}L${xy(edge + dir * width(b), b)}L${xy(edge, b)}`,
            clr,
          );
        const end = norm(f);
        let s = wedge(0, 1, p.dim) + drawZones(wedge);
        if (end > 0)
          s += alpha(
            0.24,
            polygon(`M${xy(edge, 0)}L${xy(edge + dir * width(end) * 0.64, end)}L${xy(edge, end)}`, '#fff'),
          );
        if (peakIn) {
          const a = norm(peak);
          s += path(`M${xy(edge, a)}L${xy(edge + dir * width(a), a)}`, p.ink, 3);
        }
        return s + (h ? (col === 0 ? typography(16, 18, name, 15, p.ink, 700) : '') : heading);
      }
      const num = 18,
        offset = shared ? 17 : 34;
      let s = h ? (col === 0 ? typography(13, 17, name, 14, p.ink, 600) : '') : heading;
      for (let z = 0; z < num; z++) {
        const a = (z + 0.5) / num,
          t = (j + a) / n,
          on = t <= f,
          held = peak && Math.ceil(peak * n * num) === j * num + z + 1;
        const length = offset * (0.28 + 0.72 * Math.pow(Math.sin(Math.PI * t), 0.8));
        const mark = h ? `M${7 + 86 * a} ${51 - length}v${length * 2}` : `M${x - length} ${y(a)}h${length * 2}`;
        s += path(mark, held ? p.ink : on ? tone(t) : p.dim, held ? 3.5 : on ? 2.45 : 1.8);
      }
      return s;
    })
    .join('');
}
function effectMeters(i: number, l: Placement, c: Config, v: Signal, p: Palette) {
  const r = Math.floor(i / 5) - l.row,
    k = (i % 5) - l.col,
    h = l.width >= 3,
    n = h ? l.width : l.height,
    section = h ? k : n - r - 1;
  const shared = l.width === 1 || (l.sharedBase && r === 2),
    channel = h ? r : k;
  const { levels, peaks, history, time } = v,
    label = (ch: number) => (ch ? 'R' : 'L');
  const { value, tone: tint, warn, hot } = meterScale(c, p);
  const lit = (f: number, j: number, count: number) => f * n * count >= section * count + j + 0.5;
  return (shared ? [0, 1] : [channel])
    .map((ch) => {
      const f = levels[ch],
        peak = peaks[ch],
        cx = shared ? 28 + 44 * ch : 50,
        first = h ? !k : !r;
      const tag = first ? text(h ? 14 : cx, 16, label(ch), 14, p.ink) : '';
      if (c.style === 'liquid') {
        const w = shared ? 34 : 65,
          top = !h && first ? 23 : 8,
          height = 94 - top,
          level = Math.max(0, Math.min(1, f * n - section)),
          y = 94 - height * level;
        const clip = `water${ch}`,
          t = time * 4.3 + ch;
        const wave = (phase: number) =>
          Array.from(
            { length: 15 },
            (_, j) =>
              `${j ? 'L' : 'M'}${cx - w / 2 + (w * j) / 14} ${(y + (level > 0 && level < 1 ? Math.sin(phase + j * 0.45) * 3.5 : 0)).toFixed(2)}`,
          ).join('');
        let s =
          `<clipPath id="${clip}">${box(cx - w / 2, top, w, height, 'white', 8)}</clipPath><g clip-path="url(#${clip})">` +
          box(cx - w / 2, top, w, height, p.dim, 0);
        const stops = [
          [0, p.accent],
          [warn, p.accent],
          [warn, p.warn],
          [hot, p.warn],
          [hot, p.hot],
          [1, p.hot],
        ];
        s += `<defs><linearGradient id="zone${ch}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${94 + section * height}" y2="${94 - (n - section) * height}">${stops.map(([offset, col]) => `<stop offset="${offset}" stop-color="${col}"/>`).join('')}</linearGradient></defs>`;
        for (const a of [0, 1])
          s += alpha(
            a ? 0.86 : 0.33,
            polygon(wave(t + a * 2.7) + `L${cx + w / 2} 94H${cx - w / 2}`, `url(#zone${ch})`),
          );
        if (level > 0) {
          s += path(wave(t + 2.7), p.ink, 1.9);
          for (let z = 0; z < 6; z++) {
            const yy = 94 - ((time * 16 + z * 13 + ch * 17) % height);
            if (yy > y + 5)
              s += alpha(0.48, disc(cx + w * 0.34 * Math.cos(2.4 * z + t * 0.36), yy, 1.4 + (z % 3), '#fff'));
          }
        }
        s += alpha(0.15, box(cx - w * 0.4, top + 4, 4, height - 8, 'white', 2)) + '</g>';
        const marker = peak * n - section;
        if (marker > 0 && marker <= 1) s += path(`M${cx - w / 2} ${94 - marker * height}h${w}`, p.ink, 2);
        if (h) s = `<g transform="rotate(90 50 50)">${s}</g>`;
        return s + tag;
      }
      if (c.style === 'voxel') {
        let s = '';
        const w = shared ? 16 : 31,
          total = 5,
          step = !h && first ? 12 : 15;
        for (let j = 0; j < total; j++) {
          const pos = (section * total + j + 0.5) / (total * n),
            on = lit(f, j, total),
            held = peak > 0 && Math.ceil(peak * n * total) === section * total + j + 1;
          const fill = on ? tint(pos) : held ? p.ink : p.dim;
          const a = polygon(`M0 0L${-w} -7v10L0 10L${w} 3v-10`, fill);
          const b = polygon(`M0 0L${w} -7v10L0 10`, '#000');
          const lid = `M0 -14L${w} -7L0 0L${-w} -7`;
          s =
            `<g transform="translate(${cx} ${84 - step * j})">${a + alpha(0.35, b) + polygon(lid, fill) + alpha(0.26, polygon(lid, '#fff'))}</g>` +
            s;
        }
        if (h) s = `<g transform="rotate(90 50 50)">${s}</g>`;
        return s + tag;
      }
      if (c.style === 'pinball') {
        const j = h ? k : r;
        if (shared)
          return (
            text(cx, 22, label(ch), 14, p.ink) +
            digits(value(f), cx, 49, 38, tint(f)) +
            text(cx, 81, 'dB', 12, p.secondary)
          );
        if (!j || (j === n - 1 && n >= 3)) {
          const q = j ? peak : f;
          let s = '';
          for (let b = 0; b < 8; b++) s += disc(15 + b * 10, 85, 3.2, q * 8 > b ? tint((b + 0.5) / 8) : p.dim);
          return (
            text(50, 22, label(ch) + (j ? ' · CRÊTE' : ' · dB'), 14, p.ink) +
            digits(value(q), 50, 52, 80, tint(q)) +
            s
          );
        }
        let s = '';
        const total = n === 4 ? 2 : 1,
          slot = n === 4 ? j - 1 : 0;
        for (let b = 0; b < 8; b++) {
          const x = 15 + b * 10,
            part = (slot + (b + 0.5) / 8) / total;
          const col = part <= f ? tint(part) : p.dim;
          s += box(x - 3.8, 19, 7.6, 58, col, 3) + disc(x, 86, 3, col);
        }
        return s;
      }
      if (c.style === 'wake') {
        const samples = history[ch],
          end = h ? section : n - section - 1,
          steps = 16;
        let s = alpha(0.5, path(h ? 'M5 53H95' : `M${cx} 5V95`, p.tick, 1.8));
        for (let b = 0; b < steps; b++) {
          const idx = Math.round(((end * steps + b) / (n * steps - 1)) * (samples.length - 1));
          const q = samples[idx];
          if (q === null) continue;
          const a = 4 + b * 6.1,
            breadth = (shared ? 17 : 37) * q;
          const color = tint(q),
            dim = 0.48 + (0.52 * idx) / Math.max(1, samples.length - 1);
          if (q > 0)
            s += alpha(
              dim,
              h
                ? box(a - 2.2, 53 - breadth, 4.4, breadth * 2, color, 2)
                : box(cx - breadth, a - 2.2, breadth * 2, 4.4, color, 2),
            );
        }
        if (end === n - 1)
          s += h
            ? path('M96 10V94', p.ink, 2)
            : path(`M${cx - (shared ? 16 : 37)} 96h${shared ? 32 : 74}`, p.ink, 2);
        return s + (first ? box((h ? 14 : cx) - 10, 2, 20, 17, p.dim, 4) + tag : '');
      }
    })
    .join('');
}
function instrumentMeters(i: number, l: Placement, c: Config, v: Signal, p: Palette) {
  const r = Math.floor(i / 5) - l.row,
    k = (i % 5) - l.col,
    h = l.width >= 3;
  const shared = l.width === 1 || (l.sharedBase && r === 2),
    channel = h ? r : k;
  const section = h ? k : l.height - r - 1,
    count = h ? l.width : l.height;
  const { levels, peaks, history } = v;
  const name = (ch: number) => (ch ? 'R' : 'L');
  const { value, tone: tint, zones, range } = meterScale(c, p);

  const ring = (x: number, y: number, r: number, a: number, b: number, color: string, w: number) => {
    const xy = (t: number) => [
      x + Math.cos((0.75 + 1.5 * t) * Math.PI) * r,
      y + Math.sin((0.75 + 1.5 * t) * Math.PI) * r,
    ];
    return b <= a ? '' : path(`M${xy(a)}A${r} ${r} 0 ${b - a > 2 / 3 ? 1 : 0} 1 ${xy(b)}`, color, w);
  };
  if (c.style === 'orbit') {
    const dial = (ch: number, peak = false) => {
      const f = peak ? peaks[ch] : levels[ch];
      let out = ring(50, 50, 37, 0, 1, p.dim, 9);
      for (const [a, b, color] of zones) out += ring(50, 50, 37, a, Math.min(f, b), color, 8);
      for (let j = 0; j <= 16; j++)
        out += ring(50, 50, j % 4 ? 27 : 26, j / 16, j / 16 + 0.004, p.tick, j % 4 ? 1.6 : 3);
      return (
        out +
        text(50, 56, value(f), value(f).length > 3 ? 16 : 21, p.ink) +
        text(50, 73, 'dB', 10, p.secondary) +
        text(50, 91, peak ? 'CRÊTE' : name(ch), peak ? 12 : 16, p.ink)
      );
    };
    if (count === 1)
      return [0, 1]
        .map((ch) => `<g transform="translate(${ch * 46 + 4} 21) scale(.46 .56)">${dial(ch)}</g>`)
        .join('');
    if (l.width === 1 && r < 2) return dial(r);
    if (!shared) {
      const j = h ? k : r;
      if (!j) return dial(channel);
      if (j === 1) return dial(channel, true);
    }
    return (shared ? [0, 1] : [channel])
      .map((ch) => {
        const y = shared ? 29 + 42 * ch : 52,
          span = shared ? 15 : 32;
        let out = '';
        const seq = history[ch].slice(-26);
        for (let z = 0; z < seq.length; z++) {
          const f = seq[z];
          if (f === null) continue;
          const s = 1 + f * span;
          out += box(6 + z * 3.4, y - s, 2.4, s * 2, f ? tint(f) : p.dim, 1);
        }
        return out + text(50, shared ? y + 4 : 16, shared ? '' : name(ch) + ' · 2 s', 12, p.ink);
      })
      .join('');
  }
  return (shared ? [0, 1] : [channel])
    .map((ch) => {
      const f = levels[ch],
        peak = peaks[ch],
        cx = shared ? 28 + 44 * ch : 50;
      const first = h ? !k : !r;
      const label = first ? text(h ? 15 : cx, 16, name(ch), 14, p.ink) : '';
      const y0 = first && !h ? 22 : 5,
        y1 = 95,
        span = y1 - y0;
      if (c.style === 'chevron') {
        let out = label;
        const n = 6;
        for (let j = 0; j < n; j++) {
          const t = (section * n + j + 0.5) / (count * n),
            on = t <= f,
            hold = peak > 0 && Math.ceil(peak * count * n) === section * n + j + 1;
          const color = on ? tint(t) : hold ? p.ink : p.dim,
            w = shared ? 15 : 32;
          const at = h
            ? `translate(${10 + 15 * j} 54) rotate(90)`
            : `translate(${cx} ${y1 - 8 - (j * (span - 16)) / (n - 1)})`;
          out += `<g transform="${at}"><path d="M${-w} 2 L0 -6 L${w} 2 V10 L0 2 L${-w} 10Z" fill="${color}"/></g>`;
        }
        return out;
      }
      if (c.style === 'trace') {
        const left = h ? 5 : shared ? cx - 18 : 8,
          w = h ? 90 : shared ? 36 : 84;
        const floor = h ? 90 : y1,
          range = h ? 66 : span;
        const yy = (a: number) => floor - range * (h ? a : a * count - section);
        let grid = '',
          trace = '';
        for (let j = 0; j <= 4; j++)
          grid += path(
            `M${left + (j * w) / 4} ${floor - range}v${range}M${left} ${floor - (range * j) / 4}h${w}`,
            p.tick,
            0.85,
          );
        // Draw contiguous runs only. A missing sample must not appear as silence.
        const samples = history[ch],
          last = samples.length - 1;
        const begin = h ? Math.round((k * last) / count) : 0,
          end = h ? Math.round(((k + 1) * last) / count) : last;
        const ink = h ? p.accent : tint((section + 0.5) / count);
        let area = '',
          from = 0,
          to = 0;
        for (let z = begin; z <= end + 1; z++) {
          const a = z <= end ? samples[z] : null;
          if (a === null) {
            if (trace)
              area +=
                alpha(0.22, polygon(`${trace}L${to} ${floor}H${from}`, ink)) + path(trace, ink, shared ? 1.7 : 2.5);
            trace = '';
            continue;
          }
          to = left + w * (end === begin ? 1 : (z - begin) / (end - begin));
          if (!trace) from = to;
          trace += `${trace ? 'L' : 'M'}${to.toFixed(1)} ${yy(a).toFixed(1)}`;
        }
        const dot =
          (!h || k === count - 1) && (h || (f * count >= section && f * count <= section + 1))
            ? disc(left + w, yy(f), 3.7, p.ink)
            : '';
        return (
          alpha(0.6, grid) +
          `<clipPath id="scope${ch}">${box(left, floor - range, w, range, '#fff', 0)}</clipPath><g clip-path="url(#scope${ch})">` +
          area +
          '</g>' +
          dot +
          label +
          (first && !shared ? text(92, 16, '4 s', 11, p.secondary, 'end') : '')
        );
      }
      if (c.style === 'tape') {
        const mid = Math.floor(count / 2);
        const center = 50 + (section - mid) * (h ? -90 : 90);
        let ticks = '';
        for (let n = -60; n <= c.ceiling; n++) {
          const off = (n + 60 - range * f) * 7.5,
            major = n % 5 === 0,
            at = center + (h ? off : -off);
          if (at < 6 || at > 94) continue;
          const color = tint((n + 60) / range);
          const len = major ? (shared ? 13 : 23) : shared ? 6 : 11;
          ticks += h
            ? path(`M${at} 82v-${len}`, color, major ? 3 : 1.6)
            : path(`M${cx - (shared ? 16 : 33)} ${at}h${len}`, color, major ? 3 : 1.6);
          if (major && at > 10 && at < 90 && (section !== mid || at < 29 || at > 71))
            ticks += h
              ? text(at, 49, db(n), 13, p.secondary)
              : text(cx + (shared ? 10 : 17), at + 4, db(n), shared ? 10 : 15, p.secondary);
        }
        if (section === mid) {
          const w = shared ? 41 : 80;
          ticks += box(cx - w / 2, 36, w, 29, p.ink, 4) + text(cx, 57, value(f), shared ? 13 : 22, p.dim);
        }
        return (
          ticks +
          (first
            ? h
              ? box(5, 3, 22, 17, p.dim) + text(16, 16, name(ch), 13, p.ink)
              : text(cx + (shared ? 8 : 31), 16, name(ch), 13, p.ink)
            : '')
        );
      }
    })
    .join('');
}
function styledMeters(i: number, l: Placement, c: Config, v: Signal, p: Palette) {
  const row = Math.floor(i / 5) - l.row,
    col = (i % 5) - l.col,
    h = l.width >= 3;
  const shared = l.width === 1 || (l.sharedBase && row === 2),
    channel = h ? row : col;
  const { levels, peaks } = v;
  const name = (ch: number) => (ch ? 'R' : 'L');
  const { value: dbText, tone: color, zones, scale } = meterScale(c, p);
  if (c.style === 'dial') {
    if (l.height === 1 && !h)
      return [0, 1]
        .map(
          (ch) =>
            `<g transform="translate(${ch * 46 + 4} 21) scale(.46 .61)">${needle(p, levels[ch], name(ch), color)}</g>`,
        )
        .join('');
    if (l.width === 1 && row < 2) return needle(p, levels[row], name(row), color);
    if (l.width !== 1 && (h ? col === 0 : row === 0)) return needle(p, levels[channel], name(channel), color);
    if (shared)
      return [0, 1]
        .map(
          (ch) =>
            text(18, 34 + ch * 44, name(ch), 16, p.secondary) +
            text(60, 36 + ch * 44, dbText(levels[ch]), 25, p.accent),
        )
        .join('');
    if ((!h && row === l.height - 1) || (h && col === l.width - 1))
      return (
        text(50, 24, name(channel) + ' · CRÊTE', 13, p.secondary) +
        text(50, 65, dbText(peaks[channel]), 32, color(peaks[channel])) +
        text(50, 84, 'dB', 14, p.secondary)
      );
    const n = h ? l.width - 2 : 1,
      section = h ? col - 1 : 0;
    let bars = '';
    for (let j = 0; j < 12; j++) {
      const pos = (section * 12 + j + 0.5) / (12 * n);
      bars += box(8 + j * 7, 33, 5.1, 37, pos < levels[channel] ? color(pos) : p.dim, 1);
    }
    return (
      text(50, 23, name(channel) + ' · NIVEAU', 13, p.secondary) +
      bars +
      text(50, 89, dbText(levels[channel]) + ' dB', 14, p.ink)
    );
  }
  const section = h ? col : l.height - row - 1,
    n = h ? l.width : l.height;
  const clamp = (f: number) => Math.max(0, Math.min(1, f * n - section));
  let svg = '';
  for (const ch of shared ? [0, 1] : [channel]) {
    const x = shared ? 29 + 42 * ch : 50;
    const start = !row && !h ? 23 : 8,
      end = 92;
    if (!row && !h) svg += text(x, 17, name(ch), 15, p.ink);
    if (h && !col) svg += text(15, 22, name(ch), 15, p.ink);
    if (c.style === 'dots') {
      const count = h ? 8 : 9,
        across = shared ? 3 : 5;
      for (let j = 0; j < count; j++) {
        const point = (section + (j + 0.5) / count) / n,
          lit = point < levels[ch],
          peak = peaks[ch] > 0 && Math.ceil(peaks[ch] * n * count) - 1 === section * count + j;
        for (let k = 0; k < across; k++) {
          const shift = (k - (across - 1) / 2) * (h ? 12 : shared ? 9 : 11);
          const a = h ? 11 + j * 11 : x + shift,
            b = h ? 53 + shift : end - 4 - (j * (end - start - 8)) / (count - 1);
          const col = lit ? color(point) : peak ? p.ink : p.dim;
          svg += disc(a, b, h ? 4.45 : 3.72, col);
          if (lit) svg += `<g opacity=".55">${disc(a - 1, b - 1, 1.15, '#fff')}</g>`;
        }
      }
    } else {
      const w = shared ? 16 : 25,
        len = h ? 86 : end - start;
      const rect = (a: number, b: number, fill: string) =>
        h
          ? box(7 + len * a, 38, len * (b - a), w, fill, 0)
          : box(x - w / 2, end - len * b, w, len * (b - a), fill, 0);
      svg += rect(0, 1, p.dim);
      for (const [lo, hi, fill] of zones) {
        const a = clamp(lo),
          b = clamp(Math.min(levels[ch], hi));
        if (b > a) svg += rect(a, b, fill);
      }
      const peak = peaks[ch] * n - section;
      if (peak > 0 && peak <= 1) svg += rect(Math.max(0, peak - 0.035), peak, p.ink);
      if (!shared) {
        const label = scale((section + 1) / n);
        svg += h ? text(92, 84, label, 13, p.secondary, 'end') : text(80, 24, label, 12, p.secondary);
      }
    }
  }
  return svg;
}
export function meter(index: number, layout: Placement, config: Config, view: View) {
  const p = themes[config.theme];
  const { levels, peaks } = view;
  const line = view.output.startsWith('line');
  if (line || !view.online || !levels) {
    return text(50, 52, '—', 25, p.secondary) + text(50, 75, line ? 'VU N/D' : 'SANS TRAME', 12, p.secondary);
  }
  if (config.style !== 'classic') {
    const signal: Signal = {
      levels,
      peaks: peaks ?? levels,
      time: view.time ?? 0,
      history: view.history ?? [[levels[0]], [levels[1]]],
    };
    switch (config.style) {
      case 'console':
      case 'swiss':
      case 'prism':
      case 'mesh':
        return studioMeters(index, layout, config, signal, p);
      case 'liquid':
      case 'voxel':
      case 'pinball':
      case 'wake':
        return effectMeters(index, layout, config, signal, p);
      case 'orbit':
      case 'trace':
      case 'chevron':
      case 'tape':
        return instrumentMeters(index, layout, config, signal, p);
      default:
        return styledMeters(index, layout, config, signal, p);
    }
  }
  const { height, width } = layout;
  const row = Math.floor(index / 5) - layout.row,
    col = (index % 5) - layout.col;
  const horizontal = width >= 3;
  // Segments are numbered across the whole channel, left to right or bottom to top.
  const section = horizontal ? col : height - 1 - row;
  const count = !horizontal ? 12 : width === 3 ? 10 : 8;
  const total = count * (horizontal ? width : height);
  const range = 60 + config.ceiling;
  const scale = (fraction: number) => db(Math.round(-60 + range * fraction));
  const channel = (ch: number) => (ch ? 'R' : 'L');
  const bulb = (ch: number, j: number, x: number, y: number, w: number, h: number) => {
    const slot = section * count + j;
    const belowTop = ((total - slot - 1) * range) / total;
    const color = belowTop < 6 ? p.hot : belowTop < 18 ? p.warn : p.accent;
    const fill =
      slot < Math.round(levels[ch] * total)
        ? color
        : slot + 1 === Math.round((peaks?.[ch] ?? 0) * total)
          ? p.ink
          : p.dim;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="${fill}"/>`;
  };

  let svg = '',
    ticks = '';
  if (horizontal) {
    if (!col) svg += text(10, 25, channel(row), 20, p.ink, 'start');
    svg += text(91, 24, scale((col + 1) / width), 14, p.secondary, 'end');
    for (let j = 0; j < count; j++) {
      const x = 7 + (j * 88) / count;
      const narrow = width === 3;
      svg += bulb(row, j, x, 34, narrow ? 6.25 : 8.15, 41);
      ticks += `M${x + (narrow ? 3 : 4)} 81V${j % (count / 2) ? 84 : 89}`;
    }
  } else if (height === 1) {
    for (const ch of [0, 1]) {
      const x = 16 + ch * 39;
      svg += text(x + 14, 21, channel(ch), 16, p.ink);
      for (let j = 0; j < count; j++) svg += bulb(ch, j, x, 85 - j * 5.25, 28, 3.75);
    }
  } else if (width === 1 || (layout.sharedBase && section === 0)) {
    // Shared column: keep the scale between the bars and leave room for L/R at the top.
    svg += text(50, 16, scale((section + 1) / height), 11, p.secondary);
    svg += text(50, row ? 54 : 59, scale((section + 0.5) / height), 11, p.secondary);
    if (!section) svg += text(50, 91, '−60', 11, p.secondary);
    for (const ch of [0, 1]) {
      const x = ch ? 64 : 10;
      if (!row) svg += text(x + 13, 17, channel(ch), 14, p.ink);
      for (let j = 0; j < count; j++)
        svg += bulb(ch, j, x, (8600 - (row ? 735 : 585) * j) / 100, 26, row ? 5.35 : 4.2);
    }
  } else {
    svg += row
      ? text(82, 17, scale((section + 1) / height), 11, p.secondary)
      : text(82, 24, channel(col), 19, p.ink);
    for (let j = 0; j < count; j++) {
      const y = (8600 - 735 * j) / 100;
      svg += bulb(col, j, 16, y, 40, 5.35);
      ticks += `M61 ${y + 2}H${j % 6 ? 65 : 70}`;
    }
    svg += section
      ? text(82, 55, scale((section + 0.5) / height), 11, p.secondary)
      : text(82, 92, '−60', 11, p.secondary);
  }
  return svg + (ticks ? path(ticks, p.tick, horizontal ? 1.4 : 1.5) : '');
}
