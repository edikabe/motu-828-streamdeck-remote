import type { Config, Output, Placement, View } from './model.ts';

const labels: Record<Output, string> = {
  monitors12: 'MONITOR', headphones1: 'PHONES 1', headphones2: 'PHONES 2',
  line12: 'MAIN 1–2', line34: 'LINE 3–4', line56: 'LINE 5–6', line78: 'LINE 7–8', line910: 'LINE 9–10',
};

function background(from: string, to?: string, linear = false) {
  const rect = (fill: string) => `<rect width="100" height="100" fill="${fill}"/>`;
  if (!to) return rect(from);
  const kind = linear ? 'linearGradient' : 'radialGradient';
  const geometry = linear ? 'x2="70%" y2="100%"' : 'cx="50%" cy="0%" r="60%" gradientTransform="scale(1 2)"';
  return `<defs><${kind} id="bg" ${geometry}><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></${kind}></defs>` + rect('url(#bg)');
}

const motu = {
  accent: '#52f5df', warn: '#ffb447', hot: '#ff6556', dim: '#183336',
  white: '#f3f8fa', grey: '#9bafb9', tick: '#65828d', disabled: '#65747d',
  active: '#ffac55', green: '#42d89e', unlit: '#35434c',
  normal: background('#111b20', '#090d11'), reading: background('#102b2d', '#081819', true),
  lit: background('#58301c', '#22170f'), off: background('#101418'), empty: background('#0d1013'),
};
const studio = background('#281e14', '#120f0a', true);
const palettes = {
  motu,
  studio: { ...motu, accent: '#ffcd72', warn: '#ff8534', hot: '#ff4f43', dim: '#423223',
    normal: studio, reading: studio, off: studio, lit: background('#512418') },
  mono: {
    accent: '#ececec', warn: '#f5f5f5', hot: '#ffffff', dim: '#393939',
    white: '#f7f7f7', grey: '#ababab', tick: '#7d7d7d', disabled: '#727272',
    active: '#ffffff', green: '#b4b4b4', unlit: '#414141',
    normal: background('#191919', '#0c0c0c'), reading: background('#252525', '#151515', true),
    lit: background('#393939', '#191919'), off: background('#131313'), empty: background('#101010'),
  },
};

function key(bg: string, body = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 100 100" font-family="Arial, Helvetica, sans-serif" font-weight="700">${bg}${body}</svg>`;
}
function text(x: number, y: number, value: string, size: number, color: string, anchor = 'middle') {
  return `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}">${value}</text>`;
}
function path(d: string, stroke: string, width: number) {
  return `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function db(value: number) {
  return value <= -100 ? '−∞' : String(Math.round(value * 10) / 10).replace('-', '−');
}

function meter(index: number, layout: Placement, config: Config, view: View) {
  const p = palettes[config.theme];
  const { levels, peaks } = view;
  const line = view.output.startsWith('line');
  if (line || !view.online || !levels) {
    return text(50, 52, '—', 25, p.grey) + text(50, 75, line ? 'VU N/D' : 'SANS TRAME', 12, p.grey);
  }
  const { height, width } = layout;
  const row = Math.floor(index / 5) - layout.row, col = index % 5 - layout.col;
  const horizontal = width >= 3;
  // Segments are numbered across the whole channel, left to right or bottom to top.
  const section = horizontal ? col : height - 1 - row;
  const count = !horizontal ? 12 : width === 3 ? 10 : 8;
  const total = count * (horizontal ? width : height);
  const range = 60 + config.ceiling;
  const scale = (fraction: number) => db(Math.round(-60 + range * fraction));
  const channel = (ch: number) => ch ? 'R' : 'L';
  const bulb = (ch: number, j: number, x: number, y: number, w: number, h: number) => {
    const slot = section * count + j;
    const belowTop = (total - slot - 1) * range / total;
    const color = belowTop < 6 ? p.hot : belowTop < 18 ? p.warn : p.accent;
    const fill = slot < Math.round(levels[ch] * total) ? color
      : slot + 1 === Math.round((peaks?.[ch] ?? 0) * total) ? p.white : p.dim;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1" fill="${fill}"/>`;
  };

  let svg = '', ticks = '';
  if (horizontal) {
    if (!col) svg += text(10, 25, channel(row), 20, p.white, 'start');
    svg += text(91, 24, scale((col + 1) / width), 14, p.grey, 'end');
    for (let j = 0; j < count; j++) {
      const x = 7 + j * 88 / count;
      const narrow = width === 3;
      svg += bulb(row, j, x, 34, narrow ? 6.25 : 8.15, 41);
      ticks += `M${x + (narrow ? 3 : 4)} 81V${j % (count / 2) ? 84 : 89}`;
    }
  } else if (height === 1) {
    for (const ch of [0, 1]) {
      const x = 16 + ch * 39;
      svg += text(x + 14, 21, channel(ch), 16, p.white);
      for (let j = 0; j < count; j++) svg += bulb(ch, j, x, 85 - j * 5.25, 28, 3.75);
    }
  } else if (width === 1 || (layout.sharedBase && section === 0)) {
    // Shared column: keep the scale between the bars and leave room for L/R at the top.
    svg += text(50, 16, scale((section + 1) / height), 11, p.grey);
    svg += text(50, row ? 54 : 59, scale((section + .5) / height), 11, p.grey);
    if (!section) svg += text(50, 91, '−60', 11, p.grey);
    for (const ch of [0, 1]) {
      const x = ch ? 64 : 10;
      if (!row) svg += text(x + 13, 17, channel(ch), 14, p.white);
      for (let j = 0; j < count; j++) svg += bulb(ch, j, x, (8600 - (row ? 735 : 585) * j) / 100, 26, row ? 5.35 : 4.2);
    }
  } else {
    svg += row ? text(82, 17, scale((section + 1) / height), 11, p.grey) : text(82, 24, channel(col), 19, p.white);
    for (let j = 0; j < count; j++) {
      const y = (8600 - 735 * j) / 100;
      svg += bulb(col, j, 16, y, 40, 5.35);
      ticks += `M61 ${y + 2}H${j % 6 ? 65 : 70}`;
    }
    svg += section ? text(82, 55, scale((section + .5) / height), 11, p.grey) : text(82, 92, '−60', 11, p.grey);
  }
  return svg + (ticks ? path(ticks, p.tick, horizontal ? 1.4 : 1.5) : '');
}

export function renderKey(index: number, layout: Placement, config: Config, view: View): string {
  const p = palettes[config.theme];
  const role = layout.roles[index];
  const monitor = view.output === 'monitors12';
  const gain = view.online ? view.db : null;
  switch (role) {
    case 'meter': return key(p.normal, meter(index, layout, config, view));
    case 'reserved':
      // A placeholder, not a navigation command. The user replaces it in Stream Deck.
      return key('#211d30', '<rect x="8" y="8" width="84" height="84" rx="13" stroke="#b699ed" stroke-width="2" stroke-dasharray="6 5" fill="none"/>'
        + text(50, 56, 'LIBRE', 18, '#dccaff'));
    case 'mute':
    case 'mono': {
      const mute = role === 'mute';
      const on = view.online && (mute || monitor) ? view[role] : null;
      const color = on === null ? p.disabled : on ? p.active : p.white;
      const led = on === null ? p.unlit : on ? p.active : p.green;
      const icon = mute ? path('M21 36H31L46 23V56L31 44H21Z M59 30L76 49M76 30L59 49', color, 4)
        : `<g stroke="${color}" stroke-width="4" fill="none"><circle cx="40" cy="40" r="17"/><circle cx="60" cy="40" r="17"/></g>`;
      return key(on === null ? p.off : on ? p.lit : p.normal,
        path('M38 11H62', led, 4) + icon + text(50, 82, role.toUpperCase(), 18, color));
    }
    case 'display': {
      const muted = view.online && view.mute;
      const value = gain === null ? '—' : db(gain);
      const color = muted ? p.active : gain === null ? p.grey : p.accent;
      const status = !view.online ? 'HORS LIGNE' : muted ? 'MUTE' : monitor && view.mono ? 'dB · MONO' : 'dB';
      return key(muted ? p.lit : gain === null ? p.off : p.reading,
        text(50, 24, labels[view.output], 15, p.white) + text(50, 64, value, value.length > 4 ? 31 : 37, color)
        + text(50, 86, status, 14, color));
    }
    case 'previous':
    case 'next': {
      const arrow = role === 'previous' ? 'M59 22L39 41L59 60' : 'M41 22L61 41L41 60';
      const icon = path(arrow, config.enabled.length > 1 ? p.white : p.disabled, 6);
      if (layout.readout.length === 1) return key(p.normal, icon + text(50, 84, 'SORTIE', 15, p.grey));
      if (role === 'previous') return key(p.normal, icon + text(50, 84, labels[view.output], 15, p.white));
      const value = !view.online ? 'HORS LIGNE' : gain === null ? '—' : `${db(gain)} dB`;
      const color = gain === null ? p.grey : view.mute ? p.active : p.accent;
      return key(view.online && view.mute ? p.lit : p.reading, icon + text(50, 84, value, view.online ? 19 : 14, color));
    }
    case 'down':
    case 'up': {
      const sign = role === 'up' ? 'M30 41H70M50 21V61' : 'M30 41H70';
      return key(p.normal, path(sign, gain === null ? p.disabled : p.accent, 6)
        + text(50, 84, 'VOLUME', 14, gain === null ? p.disabled : p.white));
    }
    default: return key(p.empty);
  }
}
