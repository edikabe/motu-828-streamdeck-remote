import { panelAccent, themes } from '../src/themes.ts';
import { serverPanel } from './server-panel.ts';
import type { Server } from '../src/server.ts';
import {
  defaults, formats, ids, outputs, parseConfig, placements, styles, variants,
  type Config, type Format, type Output, type Placement, type Variant,
} from '../src/model.ts';

type State = {
  kind: 'state'; server: Server | null; config: Config; online: boolean; output: Output; missing: number | null; supported: boolean; cornerPresent: boolean;
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const controls = $<HTMLFieldSetElement>('controls');
const positions = $('placements');
const muteReadout = $<HTMLInputElement>('mute-readout');
const repeat = $<HTMLInputElement>('repeat');
const ceiling = $<HTMLInputElement>('ceiling');
const filter = $('filter');
const metered: Output[] = ['monitors12', 'headphones1', 'headphones2'];
let config = parseConfig(defaults);
type Request = { kind: 'get' } | { kind: 'update'; config: Config } | { kind: 'server'; server: Server };
let publish: (message: Request) => void;
const server = serverPanel(next => publish({ kind: 'server', server: next }));

function thumbnail(place: Placement) {
  const deck = document.createElement('span');
  deck.className = 'deck';
  deck.setAttribute('aria-hidden', 'true');
  for (const role of place.roles) {
    const cell = document.createElement('i');
    cell.className = role;
    deck.append(cell);
  }
  return deck;
}

for (const [id, label] of Object.entries(styles)) $('style').append(new Option(label, id));
for (const [id, theme] of Object.entries(themes)) {
  $('theme').append(new Option(theme.label, id));
}

const formatChoices = (Object.keys(formats) as Format[]).map(format => {
  const button = document.createElement('button');
  button.type = 'button';
  const count = document.createElement('small');
  count.textContent = format === 'original' ? '15 touches' : '14 + 1';
  button.append(formats[format], count);
  button.onclick = () => update({ ...config, format });
  $('formats').append(button);
  return { format, button };
});

// A map of functions, not a second audio monitor: never invent signal or levels.
function showPreview(place: Placement) {
  const integrated = place.readout.length === 2;
  const labels = {
    display: 'Sortie · dB', mute: 'Mute', mono: 'Mono', empty: '', reserved: 'Page',
    previous: integrated ? '◀ Sortie' : '◀', next: integrated ? '▶ dB' : '▶', down: '−', up: '+',
  };
  const preview = $('preview');
  const cells = place.roles.map((role, i) => {
    const cell = document.createElement('span');
    cell.className = role;
    if (role === 'meter') {
      const horizontal = place.width >= 3;
      const row = Math.floor(i / 5);
      const both = place.width === 1 || (place.sharedBase && row === 2);
      const channel = horizontal ? row : i % 5 - place.col;
      cell.textContent = both ? 'L R' : channel ? 'R' : 'L';
      if (horizontal) cell.classList.add('horizontal');
    } else {
      cell.textContent = labels[role];
      if (place.readout.includes(i)) {
        cell.classList.add('readout');
        if (role === 'mute') cell.textContent = 'Sortie · dB\nMute';
      }
    }
    return cell;
  });
  preview.replaceChildren(...cells);
  preview.setAttribute('aria-label', cells.map(cell => cell.textContent || 'Libre').join(', '));
}

const layouts = (Object.keys(variants) as Variant[]).map(variant => {
  const button = document.createElement('button');
  button.type = 'button';
  button.onclick = () => update({ ...config, variant });
  $('variants').append(button);
  return { variant, button };
});

const checks = ids.map(id => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = id;
  label.append(input, outputs[id]);
  $('outputs').append(label);
  return { id, input, label };
});

function showLayout() {
  for (const { format, button } of formatChoices) {
    button.setAttribute('aria-pressed', String(config.format === format));
  }
  $('reserved-legend').hidden = config.format === 'original';
  $('corner-hint').hidden = config.format === 'original';
  muteReadout.checked = config.muteReadout;
  const layoutMode = `${config.format}:${config.muteReadout}`;
  for (const { variant, button } of layouts) {
    const places = placements(variant, config.format, config.muteReadout);
    const index = config.positions[variant];
    const positionKey = `${layoutMode}:${index}`;
    if (button.dataset.position !== positionKey) {
      button.dataset.position = positionKey;
      button.replaceChildren(thumbnail(places[index]), `${variant} · ${variants[variant]}`);
    }
    button.setAttribute('aria-pressed', String(config.variant === variant));
    if (config.variant !== variant) continue;
    $('position').textContent = places[index].name;
    showPreview(places[index]);
    // Keep the focused button when the plugin echoes a new position.
    const layoutKey = `${layoutMode}:${variant}`;
    if (positions.dataset.variant !== layoutKey) {
      positions.dataset.variant = layoutKey;
      positions.replaceChildren(...places.map((place, i) => {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.title = place.name;
        if (place.sharedBase) choice.title += ' · L et R partagent la touche du bas';
        else if (place.width === 1 && place.height > 1) choice.title += ' · L et R sur les mêmes touches';
        choice.setAttribute('aria-label', choice.title);
        choice.append(thumbnail(place));
        choice.onclick = () => update({ ...config, positions: { ...config.positions, [variant]: i } });
        return choice;
      }));
    }
    Array.from(positions.children).forEach((choice, i) => choice.setAttribute('aria-pressed', String(index === i)));
  }
}

function showLimit() {
  $('limit').textContent = `${ceiling.value.replace('-', '−')} dB`;
}

function render(next: Config) {
  config = next;
  showLayout();
  document.body.style.setProperty('--accent', panelAccent(config.theme));
  for (const key of ['theme', 'style', 'step', 'source', 'hold'] as const) {
    $<HTMLSelectElement>(key).value = String(config[key]);
  }
  repeat.checked = config.repeat;
  ceiling.valueAsNumber = config.ceiling;
  showLimit();
  for (const { id, input } of checks) {
    input.checked = config.enabled.includes(id);
    input.disabled = input.checked && config.enabled.length === 1;
  }
  const onlyMetered = config.enabled.length === metered.length && metered.every(id => config.enabled.includes(id));
  filter.textContent = onlyMetered ? 'Toutes les sorties' : 'Avec vumètre';
  filter.onclick = () => update({ ...config, enabled: onlyMetered ? ids : metered });
}

// Only user edits publish settings. Receiving state must never cause a write.
function update(next: Config) {
  if (controls.disabled || !next.enabled.length || JSON.stringify(next) === JSON.stringify(config)) return;
  render(next);
  publish({ kind: 'update', config: next });
}

$('reset').onclick = () => update(parseConfig(defaults));
ceiling.oninput = showLimit;
controls.onchange = () => {
  const enabled = checks.filter(({ input }) => input.checked).map(({ id }) => id);
  if (!enabled.length) return render(config);
  const value = (key: string) => $<HTMLSelectElement>(key).value;
  update(parseConfig({
    ...config, enabled, muteReadout: muteReadout.checked, theme: value('theme'), style: value('style'),
    step: Number(value('step')), repeat: repeat.checked,
    source: value('source'), hold: Number(value('hold')), ceiling: ceiling.valueAsNumber,
  }));
};
render(config);

function receive(state: State) {
  controls.disabled = !state.supported;
  server.receive(state.server, state.supported);
  $('current').textContent = outputs[state.output];
  $('status').classList.toggle('online', state.online);
  $('status').textContent = state.online ? '828 Remote en ligne' : '828 Remote hors ligne';
  $('no-meters').hidden = metered.includes(state.output);
  for (const { id, label } of checks) label.classList.toggle('current', id === state.output);
  const next = parseConfig(state.config);
  $('corner-hint').textContent = state.cornerPresent
    ? 'Glisse « Page suivante » ou une autre action sur la touche violette en bas à droite.'
    : 'Le coin en bas à droite reste disponible pour ton action Stream Deck.';
  const notice = $('notice');
  notice.hidden = state.supported && !state.missing;
  const missingCorner = !!state.missing && next.format === 'original' && !state.cornerPresent;
  const others = (state.missing ?? 0) - Number(missingCorner);
  const warnings = [];
  if (missingCorner) warnings.push('Pour revenir à 15 touches, replace « Télécommande 828 » en bas à droite.');
  if (others > 0) warnings.push(others === 1 ? 'Une touche MOTU non détectée.'
    : `${others} touches MOTU non détectées. Si la grille est complète, change de page puis reviens.`);
  notice.textContent = state.supported ? warnings.join(' ') : 'Un Stream Deck de 15 touches (5 × 3) est nécessaire.';
  if (JSON.stringify(next) !== JSON.stringify(config)) render(next);
}

function disconnected() {
  controls.disabled = true;
  server.disable();
  $('status').classList.remove('online');
  $('status').textContent = 'Stream Deck déconnecté';
  $('notice').hidden = true;
}

function connectElgatoStreamDeckSocket(port: string | number, context: string, registerEvent: string,
  _infoJSON: string, actionInfoJSON: string) {
  const localPort = Number(port);
  if (!Number.isInteger(localPort) || localPort < 1 || localPort > 65535) return disconnected();
  const { action } = JSON.parse(actionInfoJSON);
  const socket = new WebSocket(`ws://127.0.0.1:${localPort}`);
  function send(payload: Request) {
    if (socket.readyState !== WebSocket.OPEN) return disconnected();
    socket.send(JSON.stringify({ event: 'sendToPlugin', action, context, payload }));
  }
  publish = send;
  socket.onopen = () => {
    socket.send(JSON.stringify({ event: registerEvent, uuid: context }));
    send({ kind: 'get' });
  };
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.event === 'sendToPropertyInspector' && message.payload?.kind === 'state') receive(message.payload);
  };
  socket.onerror = socket.onclose = disconnected;
}

Object.assign(window, { connectElgatoStreamDeckSocket });
