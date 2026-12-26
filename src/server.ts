import { record } from './model.ts';

// This is the 828 Remote API, not the SDK socket or the CueMix hardware URL.
export type Server = { url: string; port: number };
export const defaultServer: Server = { url: 'ws://127.0.0.1', port: 8280 };

// Shared by the inspector and the plugin. Allow a pasted origin or /ws endpoint,
// including a reverse proxy prefix, but never store login details or a query.
export function parseServer(value: unknown): Server | null {
  if (!record(value) || typeof value.url !== 'string') return null;
  const input = value.url.trim();
  if (input.length > 512 || /[\s\\?#@\x00-\x1f\x7f]/.test(input)) return null;
  const source = input.includes('://') ? input : `ws://${input}`;
  const parts = /^(https?|wss?):\/\/(\[[^\]]+\]|[^:/]+)(?::(\d{1,5}))?(\/.*)?$/i.exec(source);
  if (!parts) return null;
  // Read an explicit port before URL normalizes :80 or :443 away.
  const port = parts[3] ? Number(parts[3]) : value.port;
  if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  try {
    const parsed = new URL(source);
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    const protocol = parsed.protocol === 'https:' || parsed.protocol === 'wss:' ? 'wss:' : 'ws:';
    const prefix = parsed.pathname.replace(/\/+$/, '').replace(/\/ws$/, '');
    // Reject ambiguous double suffixes instead of retargeting on every reload.
    if (prefix.endsWith('/') || prefix.endsWith('/ws')) return null;
    return { url: `${protocol}//${parsed.hostname}${prefix}`, port };
  } catch {
    return null;
  }
}

export function serverBase(server: Server): string {
  const url = new URL(server.url);
  return `${url.protocol}//${url.hostname}:${server.port}${url.pathname === '/' ? '' : url.pathname}`;
}
