import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultServer, parseServer, serverBase } from '../src/server.ts';

test('server accepts hosts and pasted URLs, preserving explicit ports and proxy prefixes', () => {
  assert.equal(serverBase(defaultServer), 'ws://127.0.0.1:8280');
  for (const [url, port, expected] of [
    ['localhost', 8281, 'ws://localhost:8281'],
    ['  HTTP://127.0.0.1:9000/ws/ ', 8280, 'ws://127.0.0.1:9000'],
    ['studio.local:3000', 8280, 'ws://studio.local:3000'],
    ['https://Studio.EXAMPLE:443/remote/ws', 8280, 'wss://studio.example:443/remote'],
    ['wss://[::1]/remote/', 443, 'wss://[::1]:443/remote'],
    ['ws://10.0.0.12:80', 8280, 'ws://10.0.0.12:80'],
  ] as const) {
    const result = parseServer({ url, port });
    assert.ok(result);
    assert.equal(serverBase(result), expected);
    assert.deepEqual(parseServer(result), result);
  }
});

test('server rejects malformed URLs, credential fields, query strings and invalid ports', () => {
  for (const url of ['', '://', 'ws://', 'ws://host:0', 'ws://host:65536', 'http://user:pass@studio',
    'host/path?token=redacted', 'host#anchor', 'file:///test', 'ws+unix:///test', 'localhost:test',
    'ws://localhost:', 'bad host', 'a\\b', 'ws://host\nother', 'http:///host', 'ws://[::1']) {
    assert.equal(parseServer({ url, port: 8280 }), null, url);
  }
  for (const port of [0, -1, 1.5, '8280', null, NaN, 65536, Infinity]) {
    assert.equal(parseServer({ url: 'localhost', port }), null);
  }
  for (const data of [null, true, [], { url: 12 }, { port: 1 }]) assert.equal(parseServer(data), null);
});
