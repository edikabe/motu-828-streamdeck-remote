import { themes, buttonPalette, readoutPalette, type Palette } from './themes.ts';
import type { Config, Output, Placement, View, Role, Style } from './model.ts';
import { key, text, path, db, disc, box, alpha, polygon, digits, typography, strokeBox } from './svg.ts';
import { meter } from './meters.ts';
const labels: Record<Output, string> = {
  monitors12: 'MONITOR',
  headphones1: 'PHONES 1',
  headphones2: 'PHONES 2',
  line12: 'MAIN 1–2',
  line34: 'LINE 3–4',
  line56: 'LINE 5–6',
  line78: 'LINE 7–8',
  line910: 'LINE 9–10',
};

const studioStyles = ['swiss', 'console', 'prism', 'mesh'];
function designKey(role: Role, p: Palette, s: Style, v: View) {
  const mode = role === 'mute' || role === 'mono',
    vol = role === 'up' || role === 'down';
  const on = mode ? (v.online && (role === 'mute' || v.output === 'monitors12') ? v[role] : null) : false;
  const bg = on === null ? p.off : on ? p.lit : p.normal,
    ink = on === null ? p.disabled : on ? p.active : p.ink;
  const led = on === null ? p.unlit : on ? p.active : p.ready,
    state = on === null ? '—' : on ? 'ON' : 'OFF';
  const color = vol ? (v.online && v.db !== null ? p.accent : p.disabled) : ink;
  const title = mode ? role.toUpperCase() : vol ? 'VOLUME' : 'SORTIE';
  const prev = role === 'previous',
    up = role === 'up';
  const icon = (x: number, y: number, weight: number, r = 20) =>
    `<g transform="translate(${x} ${y})scale(${r / 20})">` +
    path(
      vol
        ? 'M-20 0H20' + (up ? 'M0 -20V20' : '')
        : prev
          ? 'M20 0H-20L-3 -17M-20 0L-3 17'
          : 'M-20 0H20L3 -17M20 0L3 17',
      color,
      weight,
    ) +
    '</g>';
  if (s === 'swiss')
    return key(
      bg,
      typography(10, 24, title, 15, ink, 700, 'start', -0.35) +
        (mode
          ? typography(10, 82, state, 31, ink, 650, 'start', -1.6) + box(78, 69, 11, 11, led, 0)
          : icon(38, 62, 4.7, 23)),
    );
  if (s === 'console') {
    const frame = strokeBox(10, 11, 80, 78, 8, p.tick, 1.3) + alpha(0.07, box(11, 12, 78, 75, p.ink, 7));
    return key(
      bg,
      frame +
        (mode
          ? box(31, 23, 38, 5, led, 1) +
            typography(50, 56, title, 19, ink, 650) +
            typography(50, 77, state, 13, ink, 500)
          : icon(50, 41, 4, 18) + typography(50, 78, title, 11, ink, 600, 'middle', 1.2)),
    );
  }
  if (s === 'prism') {
    const shape = prev ? 'M25 47L67 24V70' : 'M75 47L33 24V70';
    return key(
      bg,
      mode
        ? polygon('M0 0H100L0 40', led) +
            typography(50, 59, title, 19, ink, 700, 'middle', 0.7) +
            typography(50, 80, state, 14, ink, 500)
        : vol
          ? icon(50, 50, 5.5, 26)
          : polygon(shape, ink),
    );
  }
  const glyph = mode ? typography(50, 51, title, 19, ink, 500, 'middle', 1.4) : icon(50, 38, 2.7, 21);
  let ticks = '';
  for (let j = 0; j < 15; j++) {
    const h = 3 + Math.sin((j * Math.PI) / 14) * 12;
    ticks += path(`M${15 + j * 5} ${76 - h / 2}v${h}`, mode ? led : color, 1.8);
  }
  return key(bg, glyph + ticks + (mode ? typography(50, 23, state, 12, ink, 650, 'middle', 1) : ''));
}

function muteIcon(muted: boolean, color: string) {
  const speaker = polygon('M15 42H29L48 25V75L29 58H15', color);
  const sound = muted
    ? 'M61 39L83 61M83 39L61 61'
    : 'M60 39Q71 50 60 61M70 29Q91 50 70 71';
  return speaker + path(sound, color, 6);
}

export function renderKey(index: number, layout: Placement, config: Config, view: View): string {
  const combined = layout.roles[index] === 'mute' && layout.readout.includes(index);
  const role = combined ? 'display' : layout.roles[index];
  const base = themes[config.theme];
  if (role === 'meter') return key(base.normal, meter(index, layout, config, view));
  const display = role === 'display' || (role === 'next' && layout.readout.length === 2);
  const nav = role === 'previous' || role === 'next';
  const volume = role === 'up' || role === 'down';
  const p = display
    ? readoutPalette(config.theme, view.online && !!view.mute, view.online && view.db !== null)
    : volume || nav
      ? buttonPalette(config.theme, volume)
      : base;
  const monitor = view.output === 'monitors12';
  const gain = view.online ? view.db : null;
  const style = config.style,
    thin = style === 'line',
    dots = style === 'dots',
    dial = style === 'dial';
  if (
    studioStyles.includes(style) &&
    (role === 'mono' || role === 'mute' || volume || (nav && layout.readout.length === 1))
  )
    return designKey(role, p, style, view);
  if (['liquid', 'voxel', 'pinball', 'wake'].includes(style)) {
    const mode = role === 'mute' || role === 'mono',
      state = mode ? (view.online && (role === 'mute' || monitor) ? view[role] : null) : false;
    const col = mode
      ? state === null
        ? p.disabled
        : state
          ? p.active
          : p.ink
      : volume
        ? gain === null
          ? p.disabled
          : p.accent
        : p.ink;
    const led = state === null ? p.unlit : state ? p.active : p.ready;
    const bg = state === null ? p.off : state ? p.lit : p.normal;
    const label = mode ? role.toUpperCase() : volume ? 'VOLUME' : 'SORTIE';
    const status = state === null ? '—' : state ? 'ON' : 'OFF';
    const arrow = role === 'previous' ? 'M60 24L40 42L60 60' : 'M40 24L60 42L40 60';
    const symbol = volume ? path('M31 42H69' + (role === 'up' ? ' M50 23V61' : ''), col, 6) : path(arrow, col, 6);
    if (mode || volume || (nav && layout.readout.length === 1)) {
      if (style === 'liquid') {
        const wave = polygon('M0 73 Q24 60 51 71T100 69V100H0', mode ? led : col);
        return key(
          bg,
          alpha(0.22, wave) +
            alpha(0.6, path('M0 73 Q24 60 51 71T100 69', mode ? led : col, 2)) +
            (mode ? disc(50, 22, 6, led) + text(50, 54, label, 21, col) : symbol) +
            text(50, 88, mode ? status : label, 14, col),
        );
      }
      if (style === 'voxel') {
        const face = polygon('M12 17L24 9H88V74L76 85H12', col);
        const top = polygon('M12 17L24 9H88L76 17', col);
        const side = polygon('M88 9V74L76 85V17', col);
        return key(
          bg,
          alpha(0.11, face) +
            alpha(0.64, top) +
            alpha(0.28, side) +
            (mode
              ? text(44, 46, label, 17, col) + text(44, 67, status, 15, col)
              : `<g transform="translate(-6 8)">${symbol}</g>`),
        );
      }
      if (style === 'pinball') {
        let lights = '';
        for (let z = 0; z < 7; z++) for (const y of [12, 88]) lights += disc(17 + z * 11, y, 2.4, mode ? led : col);
        return key(
          bg,
          lights +
            (mode
              ? text(50, 46, label, 23, col) + text(50, 70, status, 17, col)
              : symbol + text(50, 77, label, 12, col)),
        );
      }
      let bars = '';
      for (let z = 0; z < 11; z++) {
        const size = 3 + Math.abs(Math.cos(z * 1.1)) * 10;
        bars += box(13 + 7 * z, 76 - size / 2, 4, size, mode ? led : col, 2);
      }
      return key(bg, bars + (mode ? text(50, 38, label, 22, col) + text(50, 58, status, 14, col) : symbol));
    }
  }
  if (['orbit', 'trace', 'chevron', 'tape'].includes(style)) {
    const mode = role === 'mute' || role === 'mono';
    const used = mode ? (view.online && (role === 'mute' || monitor) ? view[role] : null) : false;
    const col = mode
      ? used === null
        ? p.disabled
        : used
          ? p.active
          : p.ink
      : volume
        ? gain === null
          ? p.disabled
          : p.accent
        : p.ink;
    const led = used === null ? p.unlit : used ? p.active : p.ready;
    const bg = used === null ? p.off : used ? p.lit : p.normal;
    const label = mode ? role.toUpperCase() : volume ? 'VOLUME' : 'SORTIE';
    const arrow = role === 'previous' ? 'M60 22L40 40L60 58' : 'M40 22L60 40L40 58';
    const symbol = volume ? path('M31 40H69' + (role === 'up' ? ' M50 21V59' : ''), col, 6) : path(arrow, col, 6);
    if (mode) {
      const status = used === null ? '—' : used ? 'ON' : 'OFF';
      if (style === 'orbit')
        return key(
          bg,
          path('M26 73A35 35 0 1 1 74 73', led, 4) + text(50, 48, label, 16, col) + text(50, 68, status, 13, col),
        );
      if (style === 'chevron')
        return key(
          bg,
          path('M13 21H78L87 29', led, 7) + text(50, 60, label, 23, col) + text(50, 81, status, 14, col),
        );
      if (style === 'tape')
        return key(
          bg,
          box(10, 12, 80, 31, col, 3) +
            text(50, 35, label, 20, used ? (config.theme === 'volcano' ? '#ffcd72' : '#341326') : p.dim) +
            disc(29, 69, 8, led) +
            text(59, 75, status, 17, col),
        );
      return key(
        bg,
        path('M13 29H32L39 15L48 43L57 25L63 29H87', led, 3) +
          text(50, 67, label, 21, col) +
          text(50, 85, status, 13, col),
      );
    }
    if ((volume || nav) && !(nav && layout.readout.length === 2)) {
      if (style === 'orbit')
        return key(
          bg,
          `<circle cx="50" cy="50" r="37" stroke="${col}" stroke-width="3.5" stroke-dasharray="3 4.7" fill="none"/><g transform="translate(0 10)">${symbol}</g>`,
        );
      if (style === 'chevron')
        return key(
          bg,
          (nav ? `<g transform="translate(-10)">${symbol}</g><g transform="translate(10)">${symbol}</g>` : symbol) +
            text(50, 86, label, 14, p.ink),
        );
      if (style === 'tape') return key(bg, box(11, 70, 78, 20, p.ink) + text(50, 85, label, 13, p.dim) + symbol);
      return key(bg, symbol + path('M14 78H33L40 70L47 86L55 75L60 78H86', p.secondary, 2.6));
    }
  }
  if ((thin || dots || dial) && (volume || nav) && !(nav && layout.readout.length === 2)) {
    const color = volume ? (gain === null ? p.disabled : p.accent) : p.ink;
    const label = volume ? 'VOLUME' : 'SORTIE';
    const center = thin ? 50 : 40;
    const sign = volume
      ? 'M30 0H70' + (role === 'up' ? 'M50 -20V20' : '')
      : role === 'previous'
        ? 'M60 -19L40 0L60 19'
        : 'M40 -19L60 0L40 19';
    const symbol = `<g transform="translate(0 ${center})">${path(sign, color, thin ? 4.5 : 6)}</g>`;
    if (thin)
      return key(
        p.normal,
        `<circle cx="50" cy="50" r="37" fill="none" stroke="${color}" stroke-width="2" opacity=".48"/>` + symbol,
      );
    if (dots) {
      let shape = '';
      for (let x = -3; x <= 3; x++)
        for (let y = -3; y <= 3; y++) {
          const lit = volume
            ? y === 0 || (role === 'up' && x === 0)
            : x === (role === 'previous' ? 1 : -1) * (Math.abs(y) - 1);
          if (lit) shape += disc(50 + x * 8.6, 38 + y * 8.6, 3.8, color);
        }
      return key(p.normal, shape + text(50, 87, label, 14, p.ink));
    }
    return key(
      p.normal,
      `<circle cx="50" cy="40" r="30" stroke="${color}" stroke-width="3" fill="none"/>` +
        symbol +
        text(50, 89, label, 13, p.ink),
    );
  }
  switch (role) {
    case 'reserved':
      // A placeholder, not a navigation command. The user replaces it in Stream Deck.
      return key(
        box(0, 0, 100, 100, '#211d30', 0),
        '<rect x="8" y="8" width="84" height="84" rx="13" stroke="#b699ed" stroke-width="2" stroke-dasharray="6 5" fill="none"/>' +
          text(50, 56, 'LIBRE', 18, '#dccaff'),
      );
    case 'mute':
    case 'mono': {
      const mute = role === 'mute';
      const on = view.online && (mute || monitor) ? view[role] : null;
      const color = on === null ? p.disabled : on ? p.active : p.ink;
      const led = on === null ? p.unlit : on ? p.active : p.ready;
      const icon = mute
        ? path('M21 36H31L46 23V56L31 44H21Z M59 30L76 49M76 30L59 49', color, 4)
        : `<g stroke="${color}" stroke-width="4" fill="none"><circle cx="40" cy="40" r="17"/><circle cx="60" cy="40" r="17"/></g>`;
      if (thin)
        return key(
          on === null ? p.off : on ? p.lit : p.normal,
          box(38, 20, 24, 5, led) +
            text(50, 60, role.toUpperCase(), 21, color) +
            text(50, 82, on === null ? '—' : on ? 'ON' : 'OFF', 12, color),
        );
      if (dots || dial)
        return key(
          on === null ? p.off : on ? p.lit : p.normal,
          disc(50, 26, 10, led) +
            disc(47, 23, 3, p.ink) +
            text(50, 65, role.toUpperCase(), 22, color) +
            text(50, 84, on === null ? '—' : on ? 'ON' : 'OFF', 12, color),
        );
      return key(
        on === null ? p.off : on ? p.lit : p.normal,
        path('M38 11H62', led, 4) + icon + text(50, 82, role.toUpperCase(), 18, color),
      );
    }
    case 'display': {
      const muted = view.online && view.mute;
      const value = gain === null ? '—' : db(gain);
      const color = muted ? p.active : gain === null ? p.secondary : p.accent;
      if (combined && view.online && view.muteFeedback === 'speaker' && view.mute !== null) {
        return key(muted ? p.lit : gain === null ? p.off : p.reading, muteIcon(view.mute, color));
      }
      const status = !view.online ? 'HORS LIGNE' : combined && view.mute === null ? 'MUTE ?'
        : muted ? 'MUTE' : monitor && view.mono ? 'dB · MONO' : 'dB';
      if (studioStyles.includes(style)) {
        const bg = muted ? p.lit : gain === null ? p.off : p.reading;
        if (style === 'swiss')
          return key(
            bg,
            typography(9, 24, labels[view.output], 15, p.ink, 700, 'start', -0.4) +
              typography(7, 67, value, 44, color, 750, 'start', -2) +
              typography(10, 87, status, 13, color, 600, 'start'),
          );
        if (style === 'console')
          return key(
            bg,
            typography(50, 22, labels[view.output], 14, p.ink, 600) +
              strokeBox(8, 29, 84, 42, 4, color, 1.3) +
              `<g style="font-family:monospace">${text(50, 62, value, 32, color)}</g>` +
              typography(50, 88, status, 12, color, 600),
          );
        if (style === 'prism')
          return key(
            bg,
            polygon('M0 0H100L0 13', color) +
              typography(50, 31, labels[view.output], 14, p.ink, 700) +
              typography(50, 67, value, 36, color, 750) +
              typography(50, 85, status, 13, color, 600),
          );
        return key(
          bg,
          typography(50, 24, labels[view.output], 14, p.ink, 500, 'middle', 0.5) +
            typography(50, 66, value, 41, color, 300) +
            typography(50, 86, status, 12, color, 500, 'middle', 0.8),
        );
      }
      if (style === 'pinball')
        return key(
          muted ? p.lit : gain === null ? p.off : p.reading,
          text(50, 21, labels[view.output], 15, p.ink) +
            digits(value, 50, 51, 78, color) +
            text(50, 89, status, 14, color),
        );
      if (dial || dots)
        return key(
          muted ? p.lit : gain === null ? p.off : p.reading,
          text(50, 23, labels[view.output], 15, p.ink) +
            path('M12 30H88', color, 1) +
            `<g style="font-family:monospace">${text(50, 67, value, 36, color)}</g>` +
            text(50, 86, status, 14, color),
        );
      return key(
        muted ? p.lit : gain === null ? p.off : p.reading,
        text(50, 24, labels[view.output], 15, p.ink) +
          text(50, 64, value, value.length > 4 ? 31 : 37, color) +
          text(50, 86, status, 14, color),
      );
    }
    case 'previous':
    case 'next': {
      const arrow = role === 'previous' ? 'M59 22L39 41L59 60' : 'M41 22L61 41L41 60';
      const icon = path(arrow, config.enabled.length > 1 ? p.ink : p.disabled, 6);
      if (layout.readout.length === 1) return key(p.normal, icon + text(50, 84, 'SORTIE', 15, p.secondary));
      if (role === 'previous') return key(p.normal, icon + text(50, 84, labels[view.output], 15, p.ink));
      const value = !view.online ? 'HORS LIGNE' : gain === null ? '—' : `${db(gain)} dB`;
      const color = gain === null ? p.secondary : view.mute ? p.active : p.accent;
      return key(
        view.online && view.mute ? p.lit : p.reading,
        icon + text(50, 84, value, view.online ? 19 : 14, color),
      );
    }
    case 'down':
    case 'up': {
      const sign = role === 'up' ? 'M30 41H70M50 21V61' : 'M30 41H70';
      return key(
        p.normal,
        path(sign, gain === null ? p.disabled : p.accent, 6) +
          text(50, 84, 'VOLUME', 14, gain === null ? p.disabled : p.ink),
      );
    }
    default:
      return key(p.empty);
  }
}
