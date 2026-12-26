import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocketServer, WebSocket } from 'ws';
import type { TestContext } from 'node:test';

export async function server(t: TestContext) {
  const host = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await once(host, 'listening');
  t.after(() => {
    for (const ws of host.clients) ws.terminate();
    host.close();
  });
  const address = host.address();
  if (!address || typeof address === 'string') throw Error('No local test port');
  return { host, port: address.port };
}

export async function until(fn: () => boolean, message = 'Timeout', wait = 3500) {
  const end = Date.now() + wait;
  while (!fn()) {
    if (Date.now() >= end) throw new Error(message);
    await sleep(10);
  }
}

export async function fake828(t: TestContext) {
  const { port, host } = await server(t);
  const feeds = new Map<string, WebSocket>();
  const commands: Record<string, unknown>[] = [];
  const origins: string[] = [];
  host.on('connection', (ws, req) => {
    const path = req.url!;
    if (req.headers.origin) origins.push(req.headers.origin);
    feeds.set(path, ws);
    ws.on('message', raw => commands.push(JSON.parse(raw.toString())));
    ws.on('close', () => { if (feeds.get(path) === ws) feeds.delete(path); });
  });
  function send(path: string, value: unknown) { feeds.get(path)!.send(JSON.stringify(value)); }
  async function sync() {
    await until(() => feeds.size === 4, 'Four 828 sockets expected');
    send('/ws/watch', { monitors12: -40, headphones1: -39, line12: -61 });
    send('/ws/modes', { monitors12: { mono: false, mute: false }, headphones1: { mute: true, mono: true } });
  }
  return { port, feeds, commands, origins, send, sync };
}
