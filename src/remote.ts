import WebSocket from 'ws';
import { defaultServer, serverBase, type Server } from './server.ts';
import { ids, record, type Output } from './model.ts';

export type Meter = [number, number];
type Mode = 'mute' | 'mono';
type Feed = 'commands' | 'watch' | 'modes' | 'meters';
export type Change = 'state' | 'meters' | 'lost' | 'refused';
const paths = { commands: '/ws', watch: '/ws/watch', modes: '/ws/modes', meters: '/ws/meters' };
const backoff = [1000, 5000, 15000, 30000];
const validLevel = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 100;
const bool = (v: unknown) => typeof v === 'boolean' ? v : null;

// One shared client for all keys. Only explicit key gestures reach send(); reconnects
// are read-only. Optional feeds failing must not invalidate a good volume snapshot.
export class Remote {
  private base: string;
  private readonly notify: (change: Change) => void;
  private active = false;
  private sockets = new Map<Feed, WebSocket>();
  private retries = new Map<Feed, NodeJS.Timeout>();
  private failures = { commands: 0, modes: 0, meters: 0 };
  private synced = false;
  private sequence = 0;
  private expires?: NodeJS.Timeout;
  private heartbeat?: NodeJS.Timeout;
  private pending?: { id: number; output: Output; mode?: Mode; timer: NodeJS.Timeout };
  private volumes = new Map<Output, number>();
  private rejected = new Map<Output, number>();
  private modes = new Map<Output, Record<Mode, boolean | null>>();
  private meters = new Map<Output, Meter>();

  constructor(notify: (change: Change) => void, port = defaultServer.port) {
    this.notify = notify;
    this.base = serverBase({ ...defaultServer, port });
  }
  setServer(server: Server) {
    const base = serverBase(server);
    if (this.base === base) return;
    const restart = this.active;
    this.stop(); // Forget pending commands, snapshots, retries and all old sockets.
    this.base = base;
    if (restart) this.start();
  }
  get online(): boolean {
    return this.synced && this.sockets.get('commands')?.readyState === WebSocket.OPEN
      && this.sockets.get('watch')?.readyState === WebSocket.OPEN;
  }
  db(output: Output) {
    return this.online && !this.rejected.has(output) ? this.volumes.get(output) ?? null : null;
  }
  mode(output: Output, key: Mode) {
    if (!this.online || (this.pending?.output === output && this.pending.mode === key)) return null;
    return this.modes.get(output)?.[key] ?? null;
  }
  meter(output: Output) {
    return this.online ? this.meters.get(output) ?? null : null;
  }
  start() {
    if (this.active) return;
    this.active = true;
    this.connect();
  }
  stop() {
    this.active = false;
    this.clear();
    this.failures = { commands: 0, modes: 0, meters: 0 };
  }
  private clear() {
    this.synced = false;
    clearTimeout(this.expires);
    clearInterval(this.heartbeat);
    clearTimeout(this.pending?.timer);
    this.pending = undefined;
    this.volumes.clear();
    this.modes.clear();
    this.rejected.clear();
    this.meters.clear();
    for (const timer of this.retries.values()) clearTimeout(timer);
    this.retries.clear();
    const stale = [...this.sockets.values()];
    this.sockets.clear();
    for (const ws of stale) ws.terminate();
  }
  private connect() {
    const waiting = new WeakSet<WebSocket>();
    this.heartbeat = setInterval(() => {
      for (const socket of this.sockets.values()) {
        if (socket.readyState !== WebSocket.OPEN) continue;
        if (waiting.has(socket)) { socket.terminate(); continue; }
        waiting.add(socket);
        socket.ping();
        socket.once('pong', () => waiting.delete(socket));
      }
    }, 5000);
    for (const feed of Object.keys(paths) as Feed[]) this.open(feed);
  }
  private retry(feed: 'commands' | 'meters' | 'modes') {
    if (!this.active) return;
    const delay = backoff[Math.min(this.failures[feed]++, backoff.length - 1)];
    this.retries.set(feed, setTimeout(() => {
      this.retries.delete(feed);
      if (feed === 'commands') this.connect(); else this.open(feed);
    }, delay));
  }
  private lost() {
    this.clear();
    this.retry('commands');
    this.notify('lost');
  }
  private open(feed: Feed) {
    const ws = new WebSocket(this.base + paths[feed], {
      handshakeTimeout: 3000, maxPayload: 4096, perMessageDeflate: false,
    });
    this.sockets.set(feed, ws);
    const current = () => this.sockets.get(feed) === ws;
    const timeout = feed === 'watch' ? setTimeout(() => { if (current() && !this.synced) this.lost(); }, 5000) : undefined;
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clearTimeout(timeout);
      if (!current()) return;
      if (feed === 'commands' || feed === 'watch') return this.lost();
      this.sockets.delete(feed);
      if (feed === 'modes') this.modes.clear();
      else this.meters.clear();
      this.retry(feed);
      this.notify(feed === 'modes' ? 'state' : 'meters');
    });
    ws.on('open', () => {
      if (!current()) return;
      if (this.online) this.failures.commands = 0;
      this.notify('state');
    });
    ws.on('message', (raw, binary) => {
      if (!current()) return;
      let data: unknown;
      try { if (!binary) data = JSON.parse(raw.toString()); } catch { /* Invalid frame: invalidate this feed below. */ }
      if (!record(data)) return ws.terminate();
      if (feed === 'commands') return this.reply(data);
      if (feed === 'watch') {
        clearTimeout(timeout);
        this.volumes.clear();
        for (const id of ids) {
          const db = data[id];
          if (typeof db === 'number' && Number.isInteger(db) && db >= -100 && db <= 0) this.volumes.set(id, db);
          if (this.rejected.get(id) !== db) this.rejected.delete(id);
        }
        this.synced = true;
        if (this.online) this.failures.commands = 0;
      } else if (feed === 'modes') {
        this.modes.clear();
        this.failures.modes = 0;
        for (const id of ids) {
          const value = data[id];
          if (record(value)) this.modes.set(id, { mute: bool(value.mute), mono: id === 'monitors12' ? bool(value.mono) : null });
        }
      } else {
        this.failures.meters = 0;
        this.meters.clear();
        for (const id of ids) {
          const pair = data[id];
          if (Array.isArray(pair) && pair.length === 2 && pair.every(validLevel)) this.meters.set(id, [pair[0], pair[1]]);
        }
        clearTimeout(this.expires);
        this.expires = setTimeout(() => { this.meters.clear(); this.notify('meters'); }, 750);
        return this.notify('meters');
      }
      this.notify('state');
    });
  }
  adjust(output: Output, step: number) {
    if (this.db(output) === null || !Number.isInteger(step) || !step || Math.abs(step) > 3) return false;
    return this.send(output, { action: 'adjust', db: step });
  }
  toggle(output: Output, mode: Mode) {
    const value = this.mode(output, mode);
    if (value === null) return false;
    return this.send(output, { action: mode === 'mute' ? 'setMute' : 'setMono', enabled: !value }, mode);
  }
  private send(output: Output, payload: object, mode?: Mode) {
    // Never queue a gesture behind a slow device or replay it after disconnect.
    if (!this.online || this.pending) return false;
    const id = ++this.sequence;
    this.pending = { id, output, mode, timer: setTimeout(() => this.lost(), 3000) };
    this.sockets.get('commands')!.send(JSON.stringify({ id, output, ...payload }), error => {
      if (error && this.pending?.id === id) this.lost();
    });
    if (mode) {
      this.modes.get(output)![mode] = null;
      this.notify('state');
    }
    return true;
  }
  private reply(data: Record<string, unknown>) {
    const pending = this.pending;
    if (!pending || data.id !== pending.id) return this.lost();
    clearTimeout(pending.timer);
    this.pending = undefined;
    const { output, mode } = pending;
    // Only the pushed snapshots update the displayed controls. A `sent` response
    // is not a hardware confirmation. Wait for fresh modes before another toggle.
    if (data.status === 'sent' || data.status === 'unchanged' || data.status === 'limit') {
      this.notify('state');
      return;
    }
    if (!mode && data.status === 'unknown_volume') {
      const stale = this.volumes.get(output);
      if (stale != null) this.rejected.set(output, stale);
    } else if (mode && (data.status === 'unknown_state' || data.status === 'unsupported')) {
      const values = this.modes.get(output);
      if (values) values[mode] = null;
    } else return this.lost();
    this.notify('refused');
  }
}
