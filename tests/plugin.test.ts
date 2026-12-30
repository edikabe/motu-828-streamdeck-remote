import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { WebSocket } from 'ws';
import { defaults } from '../src/model.ts';
import { fake828, server, until } from './mock.ts';

// Exercise the real Elgato SDK against two loopback fixtures, never a user's
// Stream Deck installation or 828 Remote daemon. All logs go to a temp folder.
async function mount(t: TestContext, settings: object = {}) {
  const { host, port } = await server(t);
  const fake = await fake828(t);
  const tmp = await mkdtemp(join(tmpdir(), 'motu828-'));
  const cwd = join(tmp, 'net.edikabe.motu828.sdPlugin');
  await mkdir(cwd);
  const manifest = join(cwd, 'manifest.json');
  await copyFile('net.edikabe.motu828.sdPlugin/manifest.json', manifest);
  const { UUID: uuid, Version: version } = JSON.parse(await readFile(manifest, 'utf8'));
  const device = 'local-deck';
  const hardware = { id: device, name: 'Stream Deck', type: 0, size: { rows: 3, columns: 5 } };
  const info = { application: { font: 'Arial', language: 'fr', platform: 'mac', platformVersion: '15.0', version: '8.0.0.0' },
    devices: [hardware], devicePixelRatio: 2, plugin: { uuid, version }, colors: {} };
  let socket: WebSocket;
  const images = new Map<string,string>();
  const events: string[] = [];
  const saved: unknown[] = [];
  const states: Record<string, unknown>[] = [];
  host.on('connection', ws => {
    socket = ws;
    ws.on('message', data => {
      const msg = JSON.parse(data.toString());
      events.push(msg.event);
      if (msg.event === 'setImage') images.set(msg.context, Buffer.from(msg.payload.image.split(',')[1], 'base64').toString());
      if (msg.event === 'setGlobalSettings') saved.push(msg.payload);
      if (msg.event === 'sendToPropertyInspector') states.push(msg.payload);
      if (msg.event === 'getGlobalSettings') ws.send(JSON.stringify({ event: 'didReceiveGlobalSettings', id: msg.id, payload: { settings } }));
    });
  });
  const plugin = new URL('../src/plugin.ts', import.meta.url).href;
  const child = spawn(process.execPath, ['--input-type=module', '--eval', `import {run} from '${plugin}'; await run(${fake.port})`, '--',
    '-port', String(port), '-pluginUUID', 'plugin-context', '-registerEvent', 'registerPlugin', '-info', JSON.stringify(info)], { cwd });
  let errors = '';
  child.stderr.on('data', data => { errors += data; });
  t.after(async () => {
    child.kill();
    if (errors) t.diagnostic(errors);
    await rm(tmp, { recursive: true, force: true });
  });
  await until(() => events.includes('getGlobalSettings'), 'registration did not complete');
  assert.equal(events[0], 'registerPlugin');
  function send(event: string, index: number, payload: object = {}) {
    socket.send(JSON.stringify({ event, action: 'net.edikabe.motu828.tile', context: `key-${index}`, device, payload }));
  }
  const keyData = (i: number) => ({ controller: 'Keypad', coordinates: { column: i % 5, row: Math.floor(i / 5) }, settings: {}, isInMultiAction: false, state: 0 });
  function connection(connected: boolean) {
    socket.send(JSON.stringify({ event: connected ? 'deviceDidConnect' : 'deviceDidDisconnect', device, deviceInfo: hardware }));
  }
  return { send, keyData, fake, images, saved, states, events, socket: socket!, device, connection };
}

test('Stream Deck registration, 15 keys, inspector, per-device persistence and disconnection', async t => {
  const { send, keyData, fake, images, saved, states, events, socket, device } = await mount(t);
  for (let i=0; i<15; i++) send('willAppear', i, keyData(i));
  await fake.sync();
  await until(() => images.size === 15 && !!images.get('key-10')?.includes('−40'), 'output must reflect the watch snapshot');
  send('propertyInspectorDidAppear', 10);
  send('sendToPlugin', 10, { kind: 'get' });
  await until(() => states.at(-1)?.online === true);
  assert.equal(states.at(-1)?.missing, 0);
  send('sendToPlugin', 10, { kind: 'update', config: { ...defaults, variant: 'A', enabled: ['monitors12','headphones1'] } });
  await until(() => !!images.get('key-12')?.includes('−40') && saved.length === 1);
  fake.send('/ws/meters', { monitors12: [100, 0] });
  await until(() => !!images.get('key-0')?.includes('rx="1.1"'));
  send('keyDown', 11, keyData(11));
  send('keyUp', 11, keyData(11));
  await until(() => !!images.get('key-12')?.includes('PHONES 1') && saved.length === 2);
  assert.deepEqual(fake.commands, []);
  send('keyDown', 13, keyData(13));
  send('keyUp', 13, keyData(13));
  await until(() => fake.commands.length === 1);
  assert.deepEqual(fake.commands[0], { id: 1, output: 'headphones1', action: 'adjust', db: -1 });
  fake.send('/ws', { id: 1, status: 'sent', trim: 40 });
  fake.send('/ws/watch', { monitors12: -40, headphones1: -40 });
  await until(() => !!images.get('key-12')?.includes('−40'));
  send('willDisappear', 12, keyData(12));
  await until(() => states.at(-1)?.missing === 1);
  send('keyDown', 14, keyData(14));
  await until(() => events.includes('showAlert'));
  assert.equal(fake.commands.length, 1);
  socket!.send(JSON.stringify({ event: 'deviceDidDisconnect', device }));
  await until(() => fake.feeds.size === 0);
  await sleep(20);
  assert.equal(fake.commands.length, 1);
});

test('an existing device can opt into screen Mute; only a published change shows a temporary icon', async t => {
  const legacy = { schema: 1, devices: { 'local-deck': { output: 'monitors12', config: { variant: 'D' } } } };
  const { fake, send, keyData, images, states, saved, events } = await mount(t, legacy);
  const press = (i: number) => { send('keyDown', i, keyData(i)); send('keyUp', i, keyData(i)); };
  const image = () => images.get('key-10') ?? '';
  for (let i = 0; i < 15; i++) send('willAppear', i, keyData(i));
  send('propertyInspectorDidAppear', 10);
  await fake.sync();
  await until(() => image().includes('−40') && !!images.get('key-0')?.includes('MUTE'));
  const original = image();
  press(10); // No audio command on a legacy screen.
  send('sendToPlugin', 10, { kind: 'update', config: defaults });
  await until(() => saved.length === 1 && !images.get('key-0')?.includes('MUTE'));
  assert.equal(image(), original);
  assert.deepEqual(states.at(-1)?.config, defaults);
  press(0);
  send('willDisappear', 0, keyData(0)); // A native action can replace the freed key.
  send('keyDown', 10, keyData(10));
  await until(() => fake.commands.length === 1);
  assert.deepEqual(fake.commands[0], { id: 1, action: 'setMute', output: 'monitors12', enabled: true });
  assert.equal(states.at(-1)?.missing, 0);
  send('keyUp', 10, keyData(10));
  fake.send('/ws', { id: 1, status: 'sent' });
  await until(() => image().includes('MUTE ?')); // An acknowledgement alone is not the mode.
  fake.send('/ws/modes', { monitors12: { mute: true, mono: false } });
  await until(() => image().includes('M61 39L83 61'));
  fake.send('/ws/watch', { monitors12: -41 });
  await until(() => image().includes('−41') && image().includes('>MUTE<'));
  press(10);
  await until(() => fake.commands.length === 2);
  assert.deepEqual(fake.commands[1], { id: 2, action: 'setMute', output: 'monitors12', enabled: false });
  fake.send('/ws/modes', { monitors12: { mute: false, mono: false } });
  fake.send('/ws', { id: 2, status: 'sent' });
  await until(() => image().includes('M60 39Q71 50'));
  await until(() => image().includes('−41') && image().includes('>dB<'));
  press(10);
  await until(() => fake.commands.length === 3);
  fake.send('/ws', { id: 3, status: 'unsupported' });
  await until(() => image().includes('MUTE ?'));
  press(10);
  await until(() => events.includes('showAlert'));
  assert.equal(fake.commands.length, 3);
  assert.equal(saved.length, 1);
});

test('reserved corner can become a native action; both arrow displays are required before writing', async t => {
  const legacy = { schema: 1, devices: { 'local-deck': { output: 'headphones1', config: { variant: 'A', theme: 'studio' } } } };
  const { send, keyData, fake, images, saved, states, events } = await mount(t, legacy);
  const update = (format: string) => send('sendToPlugin', 0, { kind: 'update', config: { ...defaults, theme: 'studio', muteReadout: false, variant: 'A', format } });
  const press = (i: number) => { send('keyDown', i, keyData(i)); send('keyUp', i, keyData(i)); };
  for (let i=0; i<15; i++) send('willAppear', i, keyData(i));
  await fake.sync();
  await until(() => !!images.get('key-12')?.includes('−39'));
  send('propertyInspectorDidAppear', 0);
  send('sendToPlugin', 0, { kind: 'get' });
  await until(() => states.at(-1)?.cornerPresent === true);
  assert.deepEqual(states.at(-1)?.config, { ...defaults, theme: 'studio', muteReadout: false, variant: 'A' });
  assert.deepEqual(saved, []);
  update('display');
  await until(() => !!images.get('key-14')?.includes('LIBRE') && !!images.get('key-8')?.includes('PHONES 1'));
  press(14);
  send('willDisappear', 14, keyData(14));
  await until(() => states.at(-1)?.cornerPresent === false);
  assert.equal(states.at(-1)?.missing, 0);
  images.delete('key-14');
  update('meters');
  await until(() => !!images.get('key-10')?.includes('PHONES 1') && !!images.get('key-11')?.includes('−39 dB'));
  assert.deepEqual(saved.at(-1), { schema: 1, server: { url: 'ws://127.0.0.1', port: fake.port }, devices: { 'local-deck': {
    config: { ...defaults, format: 'meters', variant: 'A', theme: 'studio', muteReadout: false }, output: 'headphones1',
  } } });
  assert.equal(states.at(-1)?.missing, 0);
  assert.deepEqual(fake.commands, []);
  press(10);
  await until(() => !!images.get('key-10')?.includes('MONITOR'));
  for (const i of [10,11]) {
    send('willDisappear', i, keyData(i));
    await until(() => states.at(-1)?.missing === 1);
    const alerts = events.filter(e => e === 'showAlert').length;
    press(13);
    await until(() => events.filter(e => e === 'showAlert').length > alerts);
    send('willAppear', i, keyData(i));
    await until(() => states.at(-1)?.missing === 0);
  }
  assert.deepEqual(fake.commands, []);
  press(12);
  await until(() => fake.commands.length === 1);
  assert.deepEqual(fake.commands[0], { id: 1, output: 'monitors12', action: 'adjust', db: -1 });
  fake.send('/ws', { id: 1, status: 'sent', trim: 41 });
  update('original');
  await until(() => states.at(-1)?.missing === 1 && !!images.get('key-12')?.includes('MONITOR'));
  assert.equal(images.has('key-14'), false);
  send('willAppear', 14, keyData(14));
  await until(() => states.at(-1)?.missing === 0 && !!images.get('key-14')?.includes('VOLUME'));
  assert.equal(fake.commands.length, 1);
});

test('USB reconnect restores the SDK keys even if only the replaced corner appears again', async t => {
  const { send, keyData, fake, images, states, connection } = await mount(t);
  for (let i = 0; i < 14; i++) send('willAppear', i, keyData(i));
  await fake.sync();
  await until(() => !!images.get('key-10')?.includes('−40'));
  connection(false);
  await until(() => fake.feeds.size === 0);
  images.clear();
  connection(true);
  send('willAppear', 14, keyData(14));
  send('propertyInspectorDidAppear', 14);
  await fake.sync();
  await until(() => states.at(-1)?.online === true);
  assert.equal(states.at(-1)?.missing, 0);
  await until(() => images.size === 15 && !!images.get('key-10')?.includes('−40'));
  send('keyDown', 7, keyData(7));
  await until(() => !!images.get('key-10')?.includes('PHONES 1'));
  assert.deepEqual(fake.commands, []);
});

test('a loading page never asks for 12 more keys; real gaps are reported after the grid settles', async t => {
  const { send, keyData, images, states } = await mount(t);
  send('willAppear', 14, keyData(14));
  send('propertyInspectorDidAppear', 14);
  await until(() => states.length > 0);
  for (let i = 0; i < 14; i++) send('willAppear', i, keyData(i));
  await until(() => images.size === 15 && states.at(-1)?.missing === 0);
  assert.ok(states.every(s => !s.missing), 'no warning while Stream Deck announces the keys one by one');
  send('willDisappear', 5, keyData(5));
  await until(() => states.at(-1)?.missing === 1);
  send('willAppear', 5, keyData(5));
  await until(() => states.at(-1)?.missing === 0);
});

test('Apply moves the four feeds, clears stale state and stops a held key, without changing layout', async t => {
  const legacy = { schema: 1, devices: { 'local-deck': { output: 'headphones1', config: { ...defaults, repeat: true } } } };
  const { fake, send, keyData, states, images, saved } = await mount(t, legacy);
  const other = await fake828(t);
  const change = (url: string, port: number) => send('sendToPlugin', 10, { kind: 'server', server: { url, port } });
  for (let i = 0; i < 15; i++) send('willAppear', i, keyData(i));
  await fake.sync();
  send('propertyInspectorDidAppear', 10);
  await until(() => states.at(-1)?.online === true);
  const original = fake.feeds.get('/ws');
  change('file:///etc', other.port);
  change('127.0.0.1', 0);
  change('http://127.0.0.1/ws', fake.port);
  send('keyDown', 11, keyData(11)); // One deliberate press, no acknowledgement.
  await until(() => fake.commands.length === 1);
  assert.equal(fake.feeds.get('/ws'), original);
  assert.deepEqual(saved, []);
  change('http://127.0.0.1/ws', other.port);
  await until(() => fake.feeds.size === 0 && other.feeds.size === 4 && !!images.get('key-10')?.includes('HORS LIGNE'));
  const target = { url: 'ws://127.0.0.1', port: other.port };
  assert.deepEqual(saved.at(-1), { ...legacy, server: target });
  assert.deepEqual(states.at(-1)?.server, target);
  assert.equal(states.at(-1)?.online, false);
  assert.equal(states.at(-1)?.output, 'headphones1');
  other.send('/ws/watch', { headphones1: -62 });
  await until(() => !!images.get('key-10')?.includes('−62'));
  await sleep(520);
  assert.deepEqual(other.commands, []);
  assert.equal(fake.commands.length, 1);
  send('keyUp', 11, keyData(11));
  send('sendToPlugin', 10, { kind: 'update', config: { ...defaults, format: 'meters' } });
  await until(() => saved.length === 2);
  assert.deepEqual(saved.at(-1), { schema: 1, server: target, devices: { 'local-deck': {
    output: 'headphones1', config: { ...defaults, format: 'meters' },
  } } });
});

test('restart loads saved server before connecting; all feeds use the configured path prefix', async t => {
  const proxy = await fake828(t);
  const server = { url: 'ws://127.0.0.1/remote', port: proxy.port };
  const { fake, send, keyData, states, saved } = await mount(t, { schema: 1, server, devices: {} });
  send('willAppear', 10, keyData(10));
  send('propertyInspectorDidAppear', 10);
  await until(() => proxy.feeds.size === 4);
  assert.deepEqual([...proxy.feeds.keys()].sort(), ['/remote/ws','/remote/ws/meters','/remote/ws/modes','/remote/ws/watch']);
  proxy.send('/remote/ws/watch', { monitors12: -55 });
  await until(() => states.at(-1)?.online === true);
  assert.deepEqual(states.at(-1)?.server, server);
  assert.equal(fake.feeds.size, 0);
  assert.deepEqual(proxy.commands, []);
  assert.deepEqual(saved, []);
});

test('invalid saved server stays offline until a valid target is explicitly applied', async t => {
  const { fake, send, keyData, states } = await mount(t, { schema: 1, server: { url: 'bad host', port: 8280 }, devices: {} });
  send('willAppear', 10, keyData(10));
  send('propertyInspectorDidAppear', 10);
  await until(() => states.at(-1)?.server === null);
  assert.equal(fake.feeds.size, 0);
  assert.equal(states.at(-1)?.online, false);
  send('sendToPlugin', 10, { kind: 'server', server: { url: '127.0.0.1', port: fake.port } });
  await fake.sync();
  await until(() => states.at(-1)?.online === true);
  assert.deepEqual(fake.commands, []);
});

test('style and palette changes keep the selected output, stop holds and issue no audio command',async t=>{
  const {fake,send,keyData,states,images,saved}=await mount(t,{schema:1,devices:{'local-deck':{
    config:{theme:'studio',repeat:true},output:'monitors12'
  }}});
  for(let i=0;i<15;i++)send('willAppear',i,keyData(i));
  await fake.sync();
  send('propertyInspectorDidAppear',10);
  await until(()=>states.at(-1)?.online===true && !!images.get('key-10')?.includes('MONITOR'));
  assert.deepEqual(states.at(-1)?.config,{...defaults,theme:'studio',repeat:true,muteReadout:false});
  send('keyDown',11,keyData(11));
  await until(()=>fake.commands.length===1);
  fake.send('/ws',{id:1,status:'sent'});
  const config={...defaults,theme:'lagoon',style:'console',repeat:true};
  send('sendToPlugin',10,{kind:'update',config});
  await until(()=>saved.length===1&&!!images.get('key-10')?.includes('#ffa88a'));
  await sleep(550);
  assert.equal(fake.commands.length,1);
  assert.equal(states.at(-1)?.output,'monitors12');
  assert.deepEqual(states.at(-1)?.config,config);
});
