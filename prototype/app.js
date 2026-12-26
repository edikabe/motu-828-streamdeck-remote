'use strict';

// Standalone UI study. No SDK, connection to CueMix, audio or saved settings.
const $ = id => document.getElementById(id);
const form = document.querySelector('.inspector');
const outputs = [
  ['Monitoring', 'MONITOR', -18], ['Phones #1', 'PHONES 1', -25],
  ['Phones #2', 'PHONES 2', -14], ['Main Out 1–2', 'MAIN 1–2', -36],
  ['Line Out 3–4', 'LINE 3–4', -32], ['Line Out 5–6', 'LINE 5–6', -48],
  ['Line Out 7–8', 'LINE 7–8', -22], ['Line Out 9–10', 'LINE 9–10', -55],
].map(([name, short, db], i) => ({ name, short, db, mute: false, mono: false, meters: i < 3 }));
// A position determines the meter footprint. In full-height mode the controls
// move around it in pairs; the left and right channels never change places.
const names = ['Gauche', 'Milieu gauche', 'Centre', 'Milieu droit', 'Droite'];
const vertical = [
  { col: 0, width: 2, full: { previous: 7, next: 8 } },
  { col: 1, width: 2, full: { mute: 0, mono: 5, previous: 8, next: 9, display: 10 } },
  { col: 2, width: 1, full: { display: 8 } },
  { col: 2, width: 2, full: { previous: 5, next: 6, display: 14, down: 10, up: 11 } },
  { col: 3, width: 2, full: { previous: 6, next: 7, display: 10, down: 11, up: 12 } },
].map((place, i) => ({ ...place, name: names[i] }));
const layouts = {
  A: { draw: rows, row: 0, height: 2, title: 'Une rangée par canal',
    places: [{ name: 'Gauche', col: 0, width: 4 }, { name: 'Droite', col: 1, width: 4 }],
    description: 'Le canal gauche (L) occupe quatre touches en haut, le droit (R) les quatre du dessous.' },
  B: { draw: columns, row: 0, height: 2, places: vertical, title: 'Deux colonnes côte à côte',
    description: 'Chaque canal monte sur deux touches. Un seul espace coupe la barre, à mi-hauteur.' },
  C: { draw: compact, row: 1, height: 1, title: 'La stéréo sur une touche',
    places: names.map((name, col) => ({ name, col, width: 1 })),
    description: 'Les deux canaux tiennent sur une seule touche, sans coupure entre les segments.' },
  D: { draw: columns, row: 0, height: 3, places: vertical, title: 'Vumètres pleine hauteur',
    description: 'Chaque canal monte sur trois touches. Les commandes de sortie et de volume restent groupées par paires.' },
};
const defaults = { A: 0, B: 1, C: 2, D: 4 };
const positions = { ...defaults };
const fixedControls = { mute: 4, mono: 9, previous: 10, next: 11, display: 12, down: 13, up: 14 };
let slots;
const palettes = {
  motu:   { accent: '#52f5df', warn: '#ffb447', hot: '#ff6556', dim: '#183336' },
  studio: { accent: '#ffcd72', warn: '#ff8534', hot: '#ff4f43', dim: '#423223' },
  mono:   { accent: '#e5edf1', warn: '#f5f5f5', hot: '#ffffff', dim: '#343a42' },
};
const white = '#f3f8fa', grey = '#9bafb9', amber = '#ffac55';
const db = value => value <= -100 ? '−∞' : String(value).replace('-', '−');
let current = 0;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
let time = 1.84;
let palette = palettes.motu;

// The filtered list controls navigation, not the identity or gain of an output.
const checks = outputs.map(o => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.defaultChecked = true;
  label.append(input, o.name);
  $('outputs').append(label);
  return input;
});
function selected() {
  return checks.flatMap((box, i) => box.checked ? [i] : []);
}
function nextOutput(direction) {
  stopRepeat();
  const list = selected();
  current = list[(list.indexOf(current) + direction + list.length) % list.length];
  clearPeaks();
  render();
}
function configure() {
  stopRepeat();
  if (!checks[current].checked) {
    current = selected().find(i => i > current) ?? selected()[0];
  }
  clearPeaks();
  render();
}
$('filter').onclick = () => {
  const showAll = checks.every((box, i) => box.checked === outputs[i].meters);
  checks.forEach((box, i) => { box.checked = showAll || outputs[i].meters; });
  configure();
};

// SVG coordinates are local to a single key. The physical gaps never contain graphics.
const keys = Array.from({ length: 15 }, () => {
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"></svg>';
  $('deck').append(button);
  return button;
});
function key(n, svg, label, action = null, style = '') {
  const button = keys[n];
  button.firstElementChild.innerHTML = svg;
  button.className = 'key ' + style;
  button.removeAttribute('aria-pressed');
  button.disabled = !action;
  button.onclick = action;
  button.setAttribute('aria-label', label);
  button.title = label;
}
function text(x, y, value, size = 14, color = white, weight = 650, anchor = 'middle') {
  return `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}">${value}</text>`;
}
function path(d, stroke = white, width = 5) {
  return `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function mode(n, kind) {
  const o = outputs[current];
  const mute = kind === 'mute';
  const available = mute || current === 0;
  const active = o[kind];
  const color = active ? amber : available ? white : '#65747d';
  const led = active ? amber : available ? '#42d89e' : '#35434c';
  const label = kind.toUpperCase();
  const icon = mute
    ? path('M21 36H31L46 23V56L31 44H21Z M59 30L76 49M76 30L59 49', color, 4)
    : `<g stroke="${color}" stroke-width="4" fill="none"><circle cx="40" cy="40" r="17"/><circle cx="60" cy="40" r="17"/></g>`;
  const toggle = () => {
    stopRepeat();
    o[kind] = !o[kind];
    clearPeaks();
    render();
  };
  key(n, path('M38 11H62', led, 4) + icon + text(50, 82, label, 18, color, 720),
    available ? label : 'MONO réservé à Monitoring', available ? toggle : null, active ? 'lit' : available ? '' : 'off');
  if (available) keys[n].setAttribute('aria-pressed', String(active));
  else keys[n].removeAttribute('aria-pressed');
}
function volumeStep(direction) {
  const o = outputs[current];
  o.db = Math.max(-100, Math.min(0, o.db + direction * Number($('step').value)));
  if (paused) clearPeaks();
  displayVolume();
  signal(0);
}
let repeatTimer;
function stopRepeat() {
  clearTimeout(repeatTimer);
}
// Resolve pointer presses against the live layout, never an old volume key.
$('deck').onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  const button = event.target.closest('.key');
  const direction = button === keys[slots.down] ? -1 : button === keys[slots.up] ? 1 : 0;
  if (!direction) return;
  stopRepeat();
  button.setPointerCapture(event.pointerId);
  volumeStep(direction);
  if (!$('repeat').checked) return;
  const repeat = () => {
    volumeStep(direction);
    repeatTimer = setTimeout(repeat, 175);
  };
  repeatTimer = setTimeout(repeat, 470);
};
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  $('deck').addEventListener(event, stopRepeat);
}
window.addEventListener('blur', stopRepeat);
document.addEventListener('visibilitychange', stopRepeat);
function displayVolume() {
  const o = outputs[current];
  const color = o.mute ? amber : palette.accent;
  $('status').innerHTML = (o.mute ? '<b>MUTE</b>' : '') + (o.mono ? '<b>MONO</b>' : '<span class="channel">Stéréo</span>') + `<strong>${db(o.db)} dB</strong>`;
  key(slots.display, text(50, 24, o.short, 15, white, 680) + text(50, 64, db(o.db), 37, color, 720)
    + text(50, 86, o.mute ? 'MUTE' : o.mono ? 'dB · MONO' : 'dB', 14, color),
    `${o.name} : ${db(o.db)} dB · Voir les réglages`, openInspector, o.mute ? 'lit' : 'reading');
}
function controls(list) {
  $('name').textContent = outputs[current].name;
  const rank = list.indexOf(current) + 1;
  $('position').textContent = `0${rank} / 0${list.length}`;
  $('pages').innerHTML = list.map(i => `<i class="${i === current ? 'on' : ''}"></i>`).join('');
  mode(slots.mute, 'mute');
  mode(slots.mono, 'mono');
  for (const sign of [-1, 1]) {
    const left = sign === -1;
    key(left ? slots.previous : slots.next, path(left ? 'M59 22L39 41L59 60' : 'M41 22L61 41L41 60', list.length > 1 ? white : '#65747d', 6)
      + text(50, 84, 'SORTIE', 15, grey), left ? 'Sortie précédente' : 'Sortie suivante', list.length > 1 ? () => nextOutput(sign) : null);
    key(left ? slots.down : slots.up, path('M30 41H70' + (left ? '' : 'M50 21V61'), palette.accent, 6) + text(50, 84, 'VOLUME', 14),
      `${left ? 'Baisser' : 'Monter'} de ${$('step').value} dB`, event => {
        // Pointer presses are handled on pointerdown, clicks with no pointer are keyboard/AT.
        if (event.detail === 0) volumeStep(sign);
      });
  }
  displayVolume();
}

// Only the visual segmentation changes between layouts. All use the same stereo sample.
let lamps = [];
let ceiling = 0;
const scale = fraction => db(Math.round(-60 + (60 + ceiling) * fraction));
function bulb(channel, slot, total, x, y, width, height) {
  const belowTop = (1 - (slot + 1) / total) * (60 + ceiling);
  const color = belowTop < 6 ? palette.hot : belowTop < 18 ? palette.warn : palette.accent;
  const id = lamps.length;
  lamps.push({ channel, slot, total, color });
  return `<rect id="b${id}" x="${x}" y="${y}" width="${width}" height="${height}" rx="1.1"/>`;
}
function meterKey(index, svg, label) {
  // No data is not silence. Keep exactly the same footprint, even on line outputs.
  if (outputs[current].meters) key(index, svg, label);
  else key(index, text(50, 52, '—', 25, grey) + text(50, 75, 'VU N/D', 13, grey), 'Mesure indisponible');
}
function rows({ col: firstColumn }) {
  for (const ch of [0, 1]) {
    for (let col = 0; col < 4; col++) {
      let svg = (col === 0 ? text(10, 25, ch ? 'R' : 'L', 20, white, 750, 'start') : '')
        + text(91, 24, scale((col + 1) / 4), 14, grey, 600, 'end');
      for (let j = 0; j < 8; j++) {
        const x = 7 + j * 11;
        svg += bulb(ch, col * 8 + j, 32, x, 34, 8.15, 41) + path(`M${x + 4} 81V${j % 4 ? 84 : 89}`, '#66818a', 1.4);
      }
      meterKey(ch * 5 + firstColumn + col, svg, `Canal ${ch ? 'droit' : 'gauche'} · segment ${col + 1} sur 4`);
    }
  }
}
function columns({ col: firstColumn, width }, height) {
  if (width === 1) return centeredStereo(height);
  for (const ch of [0, 1]) {
    for (let row = 0; row < height; row++) {
      // Key rows count down from the top; each bar fills from the bottom.
      const section = height - 1 - row;
      let svg = row === 0
        ? text(82, 24, ch ? 'R' : 'L', 19, white, 700)
        : text(82, 17, scale((section + 1) / height), 11, grey, 700);
      for (let j = 0; j < 12; j++) {
        const y = 86 - 7.35 * j;
        svg += bulb(ch, 12 * section + j, 12 * height, 16, y, 40, 5.35) + path(`M61 ${y + 2}H${j % 6 ? 65 : 70}`, '#65828d', 1.5);
      }
      svg += section === 0 ? text(82, 92, '−60', 11, grey) : text(82, 55, scale((section + .5) / height), 11, grey);
      const position = row === 0 ? 'haut' : section === 0 ? 'bas' : 'milieu';
      meterKey(row * 5 + firstColumn + ch, svg, `Canal ${ch ? 'droit' : 'gauche'} · ${position}`);
    }
  }
}
function centeredStereo(height) {
  // Two independent bars share the central key on every row, with the scale between them.
  for (let row = 0; row < height; row++) {
    const section = height - 1 - row;
    let svg = text(50, 16, scale((section + 1) / height), 11, grey);
    svg += text(50, row === 0 ? 59 : 54, scale((section + .5) / height), 11, grey);
    if (section === 0) svg += text(50, 91, '−60', 11, grey);
    for (const ch of [0, 1]) {
      const x = ch === 0 ? 10 : 64;
      if (row === 0) svg += text(x + 13, 17, ch ? 'R' : 'L', 14, white, 700);
      for (let j = 0; j < 12; j++) {
        const y = 86 - (row === 0 ? 5.85 : 7.35) * j;
        svg += bulb(ch, 12 * section + j, 12 * height, x, y, 26, row === 0 ? 4.2 : 5.35);
      }
    }
    meterKey(row * 5 + 2, svg, `Stéréo L / R · rangée ${row + 1} sur ${height}`);
  }
}
function compact({ col }) {
  let svg = '';
  for (const ch of [0, 1]) {
    const x = 16 + ch * 39;
    svg += text(x + 14, 21, ch ? 'R' : 'L', 16, white, 720);
    for (let j = 0; j < 12; j++) svg += bulb(ch, j, 12, x, 85 - j * 5.25, 28, 3.75);
  }
  meterKey(5 + col, svg, 'Activité stéréo L / R');
}
const peaks = [0, 0], holds = [0, 0];
function clearPeaks() {
  peaks.fill(0);
  holds.fill(0);
}
function signal(elapsed) {
  const o = outputs[current];
  if (!o.meters) return;
  const v = 6.9 * time + current * 2.7;
  const bump = Math.max(0, Math.cos(v * 1.63)) ** 6;
  const base = -9 + 5 * Math.sin(v * .41) + 2.4 * Math.cos(v * .89) + 7 * bump;
  const samples = [base + 3.4 * Math.sin(v * .7) + 2.6 * Math.cos(2.4 * v), base - 3.7 * Math.sin(v * .7) - 1.4 + 3.1 * Math.cos(2.6 * v)];
  if (o.mono) samples.fill((samples[0] + samples[1]) / 2);
  const post = $('source').value === 'post';
  const hold = Number($('hold').value) / 1000;
  const levels = samples.map((sample, ch) => {
    const level = Math.min(sample, 0) + (post ? o.db : 0);
    const fraction = post && o.mute ? 0 : Math.min(1, Math.max(0, (60 + level) / (60 + ceiling)));
    if (!hold || fraction >= peaks[ch]) {
      peaks[ch] = fraction;
      holds[ch] = time + hold;
    } else if (holds[ch] < time) {
      peaks[ch] = Math.max(fraction, peaks[ch] - elapsed * .52);
    }
    return fraction;
  });
  for (const lamp of lamps) {
    const lit = Math.round(levels[lamp.channel] * lamp.total);
    const peak = Math.round(peaks[lamp.channel] * lamp.total);
    const fill = lamp.slot < lit ? lamp.color : lamp.slot === peak - 1 ? white : palette.dim;
    if (lamp.fill !== fill) {
      lamp.node.setAttribute('fill', fill);
      lamp.fill = fill;
    }
  }
}

function showPositions(variant, layout, place) {
  const group = $('placements');
  if (group.dataset.variant !== variant) {
    group.dataset.variant = variant;
    group.replaceChildren(...layout.places.map((option, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      const shared = layout.draw === columns && option.width === 1;
      button.title = shared ? 'Centre · L et R sur les mêmes touches' : option.name;
      button.setAttribute('aria-label', button.title);
      const cells = keys.map((_, n) => {
        const row = Math.floor(n / 5), col = n % 5;
        const active = row >= layout.row && row < layout.row + layout.height
          && col >= option.col && col < option.col + option.width;
        const fill = active ? 'fill="currentColor"' : 'class="empty" fill="#525960"';
        return `<rect x="${col * 10}" y="${row * 10}" width="8" height="8" rx="1.7" ${fill}/>`;
      });
      button.innerHTML = `<svg viewBox="0 0 48 28" aria-hidden="true">${cells.join('')}</svg>`;
      button.onclick = () => {
        stopRepeat();
        positions[variant] = i;
        render();
      };
      return button;
    }));
  }
  $('placement-name').textContent = place.name;
  Array.from(group.children).forEach((button, i) => button.setAttribute('aria-pressed', String(i === positions[variant])));
}

function render() {
  const o = outputs[current];
  const variant = $('variant').value;
  const layout = layouts[variant];
  const place = layout.places[positions[variant]];
  showPositions(variant, layout, place);
  const list = selected();
  palette = palettes[$('theme').value];
  $('deck').dataset.theme = $('theme').value;
  ceiling = Number($('ceiling').value);
  $('limit').value = `${db(ceiling)} dB`;
  checks.forEach((box, i) => {
    box.disabled = list.length === 1 && box.checked;
    box.parentElement.classList.toggle('current', i === current);
  });
  $('filter').textContent = checks.every((box, i) => box.checked === outputs[i].meters) ? 'Toutes les sorties' : 'Avec vumètre';
  slots = { ...fixedControls };
  if (place.col + place.width === 5) Object.assign(slots, { mute: 0, mono: 5 });
  if (layout.height === 3) Object.assign(slots, place.full);
  controls(list);
  lamps = [];
  const reserved = Object.values(slots);
  keys.forEach((_, n) => {
    if (!reserved.includes(n)) key(n, '', 'Touche libre', null, 'free');
  });
  layout.draw(place, layout.height);
  if (o.meters) {
    lamps.forEach((lamp, i) => { lamp.node = $('b' + i); });
    signal(0);
  }
  $('layout').textContent = o.meters ? layout.title : 'Vumètre indisponible';
  const description = layout.draw === columns && place.width === 1
    ? 'Les canaux L et R partagent les touches de la colonne centrale. L’échelle entre les deux barres est commune.'
    : layout.description;
  $('explain').textContent = o.meters ? description : `828 Remote ne fournit pas encore de mesures pour ${o.name}. Les tirets ne signifient pas que la sortie est silencieuse.`;
  const used = place.width * layout.height;
  const free = keys.length - reserved.length - used;
  $('note').textContent = `VU : ${used} ${used === 1 ? 'touche' : 'touches'} · ${free ? free + ' libres' : 'aucune libre'} · pas de ${$('step').value} dB`;
  $('pause').disabled = !o.meters;
  $('pause').textContent = paused ? 'Animer' : 'Figer';
  document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === $('variant').value)));
}
function choose(variant) {
  stopRepeat();
  $('variant').value = variant;
  try {
    const url = new URL(location.href);
    url.searchParams.set('variant', variant);
    history.replaceState(null, '', url.href);
  } catch { /* A sandbox may block URL updates. The in-memory choice still works. */ }
  render();
}
function cycle(amount) {
  const { options, selectedIndex } = $('variant');
  choose(options[(selectedIndex + amount + options.length) % options.length].value);
}
function openInspector() {
  form.scrollIntoView({ block: 'nearest' });
  $('variant').focus({ preventScroll: true });
}
$('settings-link').onclick = openInspector;
$('pause').onclick = () => { paused = !paused; render(); };
form.oninput = event => {
  if (event.target === $('variant')) choose($('variant').value);
  else configure();
};
form.onreset = () => queueMicrotask(() => {
  Object.assign(positions, defaults);
  clearPeaks();
  choose('A');
});
form.onsubmit = event => event.preventDefault();
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => choose(b.dataset.v));
document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => cycle(Number(b.dataset.step)));
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches('input,textarea,select,[contenteditable]')) return;
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    cycle(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
let last = 0;
function frame(ms) {
  if (ms - last > 55) {
    const dt = Math.min(.09, (ms - last) / 1000);
    last = ms;
    if (!paused) { time += dt; signal(dt); }
  }
  requestAnimationFrame(frame);
}
const initial = new URLSearchParams(location.search).get('variant');
if (Object.hasOwn(layouts, initial)) $('variant').value = initial;
render();
requestAnimationFrame(frame);
