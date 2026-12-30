import streamDeck, { type KeyDownEvent, type ActionContext, type WillAppearEvent } from '@elgato/streamdeck';
import { Deck } from './deck.ts';
import { cornerIndex, defaults, ids, parseConfig, record, type Config, type Output } from './model.ts';
import { Remote } from './remote.ts';
import { defaultServer, parseServer, serverBase, type Server } from './server.ts';
import { renderKey } from './render.ts';

type Key = KeyDownEvent['action'];
type Tile = { key: Key; index: number; image?: string };
type Surface = { deck: Deck; tiles: Map<string, Tile>; settling?: NodeJS.Timeout };
type Saved = { config: Config; output: Output };
const supported = (action: ActionContext) => action.device.size.columns === 5 && action.device.size.rows === 3;
const log = (error: unknown) => streamDeck.logger.error(String(error));

// Tests inject the initial loopback port. One connection target is shared by all
// devices; a layout change or an imported profile must never redirect it.
export async function run(port = defaultServer.port) {
  let server: Server | null = { ...defaultServer, port };
  const devices = new Map<string, Surface>();
  const saved = new Map<string, Saved>();
  const detached = new Set<string>();
  let loaded = false;
  let timer: NodeJS.Timeout | undefined;
  let lastInspector = '';
  const remote = new Remote(change => {
    if (change === 'meters') return; // sample the latest frame on our own clock
    for (const { deck } of devices.values()) {
      if (change === 'lost' || change === 'refused') deck.cancel();
    }
    refresh();
  }, port);

  // Elgato sends a burst of per-key events, not an atomic page snapshot.
  // Defer only incomplete-grid warnings, never rendering or the readout guard.
  function settle(surface: Surface) {
    clearTimeout(surface.settling);
    surface.settling = setTimeout(() => {
      surface.settling = undefined;
      inspector();
    }, 250);
  }
  function inspector(force = false) {
    const action = streamDeck.ui.action;
    if (!action || !loaded) return;
    const surface = devices.get(action.device.id);
    const deck = surface?.deck;
    const indices = new Set(Array.from(surface?.tiles.values() ?? [], t => t.index));
    const missing = deck?.layout.roles.filter((r, i) => r !== 'empty' && r !== 'reserved' && !indices.has(i)).length ?? 0;
    const payload = {
      kind: 'state', server, config: deck?.config ?? defaults, output: deck?.output ?? ids[0],
      online: remote.online, supported: supported(action) && !!surface,
      missing: missing && surface?.settling ? null : missing, cornerPresent: indices.has(cornerIndex),
    };
    const signature = action.id + JSON.stringify(payload);
    if (!force && signature === lastInspector) return;
    lastInspector = signature;
    void streamDeck.ui.sendToPropertyInspector(payload).catch(log);
  }
  function refresh(tick = false) {
    if (!loaded) return;
    const now = performance.now();
    for (const { deck, tiles } of devices.values()) {
      const view = deck.view(now);
      for (const tile of tiles.values()) {
        // The same clock restores the readout even when no audio frames arrive.
        const role = deck.layout.roles[tile.index];
        if (tick && role !== 'meter' && !(role === 'mute' && deck.config.muteReadout)) continue;
        if (role === 'mute' && view.muteFeedback === 'waiting' && tile.image) continue;
        const svg = renderKey(tile.index, deck.layout, deck.config, view);
        if (svg === tile.image) continue;
        tile.image = svg;
        void tile.key.setImage('data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')).catch(error => {
          tile.image = undefined;
          log(error);
        });
      }
    }
    if (!tick) inspector();
  }
  function activate() {
    if (!loaded || !devices.size || timer) return;
    if (server) remote.start();
    timer = setInterval(() => refresh(true), 80); // <= 12.5 frames/s, only changed tiles are sent
  }
  function remove(device: string, context?: string) {
    const surface = devices.get(device);
    if (!surface) return;
    surface.deck.cancel();
    if (context) surface.tiles.delete(context);
    if (!context || !surface.tiles.size) {
      clearTimeout(surface.settling);
      devices.delete(device);
    } else settle(surface);
    if (!devices.size) {
      clearInterval(timer);
      timer = undefined;
      remote.stop();
    }
    inspector();
  }
  function persist() {
    void streamDeck.settings.setGlobalSettings({ schema: 1, server, devices: Object.fromEntries(saved) }).catch(log);
  }
  function save(device: string, deck: Deck) {
    saved.set(device, { config: deck.config, output: deck.output });
    persist();
  }
  function changeServer(value: unknown) {
    const next = parseServer(value);
    if (!next || (server && serverBase(next) === serverBase(server))) return inspector(true);
    for (const { deck } of devices.values()) deck.cancel();
    server = next;
    remote.setServer(next);
    if (devices.size) remote.start();
    persist();
    refresh();
  }
  function createDeck(device: string) {
    const settings = saved.get(device);
    return new Deck(remote, settings?.config ?? parseConfig(defaults), settings?.output);
  }
  function track(action: WillAppearEvent['action']) {
    if (detached.has(action.device.id)) return;
    if (!action.isKey() || !action.coordinates || action.isInMultiAction()) return;
    const { row, column } = action.coordinates;
    if (!supported(action) || row < 0 || column < 0 || row >= 3 || column >= 5) {
      void action.setTitle('5 × 3').catch(log);
      return;
    }
    const id = action.device.id;
    const surface = devices.get(id) ?? { deck: createDeck(id), tiles: new Map<string, Tile>() };
    surface.tiles.set(action.id, { key: action, index: row * 5 + column });
    devices.set(id, surface);
    settle(surface);
    return surface;
  }
  streamDeck.actions.onWillAppear(({ action }) => {
    if (!track(action)) return;
    activate();
    refresh();
  });
  streamDeck.actions.onWillDisappear(({ action }) => remove(action.device.id, action.id));
  streamDeck.devices.onDeviceDidDisconnect(({ device }) => {
    if (!device) return;
    detached.add(device.id);
    remove(device.id);
  });
  streamDeck.devices.onDeviceDidConnect(({ device }) => {
    detached.delete(device.id);
    // Stream Deck can keep the visible actions across a USB disconnect without
    // replaying willAppear. Rebuild from the SDK, never from a saved profile.
    for (const action of device.actions) track(action);
    activate();
    refresh();
  });
  streamDeck.system.onSystemDidWakeUp(() => {
    for (const { deck, tiles } of devices.values()) {
      deck.cancel();
      for (const tile of tiles.values()) tile.image = undefined;
    }
    remote.stop();
    if (loaded && devices.size && server) remote.start();
    refresh();
  });
  streamDeck.actions.onKeyUp(({ action }) => devices.get(action.device.id)?.deck.release());
  streamDeck.actions.onKeyDown(({ action }) => {
    const surface = devices.get(action.device.id);
    const tile = surface?.tiles.get(action.id);
    if (!loaded || !surface || !tile || !tile.image) return;
    const { deck, tiles } = surface;
    const role = deck.layout.roles[tile.index];
    if (role === 'reserved' || role === 'empty') return;
    const before = deck.output;
    // Require the actual readout, not the key(s) it replaced.
    const active = [...tiles.values()];
    const visible = deck.layout.readout.every(index => active.some(t => t.index === index && t.image));
    if (!visible || !deck.press(tile.index)) {
      deck.release();
      void action.showAlert().catch(log);
      return;
    }
    if (before !== deck.output) save(action.device.id, deck);
    refresh();
  });
  streamDeck.ui.onDidAppear(() => inspector(true));
  streamDeck.ui.onSendToPlugin(({ action, payload }) => {
    if (!loaded || !record(payload) || action.id !== streamDeck.ui.action?.id) return;
    const surface = devices.get(action.device.id);
    if (payload.kind === 'server' && surface) return changeServer(payload.server);
    if (payload.kind === 'update' && surface && record(payload.config)) {
      surface.deck.configure(parseConfig(payload.config));
      save(action.device.id, surface.deck);
      refresh();
    } else inspector(true);
  });
  await streamDeck.connect();
  const data = await streamDeck.settings.getGlobalSettings();
  // Schema 1 before 0.3 has no server: keep the original loopback default.
  // A malformed explicit target must not fall through to a different interface.
  if (data.schema === 1 && 'server' in data) {
    server = parseServer(data.server);
    if (server) remote.setServer(server);
  }
  if (data.schema === 1 && record(data.devices)) {
    for (const [id, settings] of Object.entries(data.devices)) {
      if (!record(settings)) continue;
      const config = parseConfig(settings.config);
      const output = config.enabled.find(o => o === settings.output) ?? config.enabled[0];
      saved.set(id, { config, output });
    }
  }
  for (const [id, surface] of devices) surface.deck = createDeck(id);
  loaded = true;
  activate();
  refresh();
}
