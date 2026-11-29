import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { handleStudio, LogRing, studioFiles, type StudioBridge } from '../commands/worlds-studio-bridge.js';

const place = { format: 'crossly-place/1', services: { Workspace: { children: [] } } };
const bundle = (files: Array<{ path: string; text: string }>) => ({ format: 'crossly-worlds-project/1', files });

describe('studio bridge', () => {
  let dir: string;
  let server: Server;
  let base: string;
  let bridge: StudioBridge;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'studio-bridge-'));
    bridge = { key: 'k'.repeat(24), dir, logs: new LogRing(3), status: () => ({ name: 'p', serverUrl: 'ws://x', ticketsAt: 'http://t', running: true, error: null }) };
    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://local');
      void handleStudio(req, res, url, bridge).then((handled) => {
        if (!handled) res.writeHead(418).end();
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const a = server.address() as { port: number };
    base = `http://127.0.0.1:${a.port}`;
  });
  afterEach(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    await rm(dir, { recursive: true, force: true });
  });

  const auth = () => ({ authorization: `Bearer ${bridge.key}` });

  it('refuses calls without the session key', async () => {
    expect((await fetch(`${base}/studio/hello`)).status).toBe(401);
    expect((await fetch(`${base}/studio/hello`, { headers: { authorization: 'Bearer nope' } })).status).toBe(401);
    expect((await fetch(`${base}/studio/hello`, { headers: auth() })).status).toBe(200);
  });

  it('answers the private-network preflight', async () => {
    const r = await fetch(`${base}/studio/project`, { method: 'OPTIONS', headers: { 'access-control-request-private-network': 'true' } });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-private-network')).toBe('true');
  });

  it('writes world.json and place.json and logs the push', async () => {
    const r = await fetch(`${base}/studio/project`, {
      method: 'PUT',
      headers: { ...auth(), 'content-type': 'application/json' },
      body: JSON.stringify(bundle([{ path: 'place.json', text: JSON.stringify(place) }, { path: 'world.json', text: '{"name":"X"}' }])),
    });
    expect(r.status).toBe(200);
    expect(JSON.parse(await readFile(path.join(dir, 'place.json'), 'utf8'))).toEqual(place);
    const logs = (await (await fetch(`${base}/studio/logs?after=0`, { headers: auth() })).json()) as { lines: Array<{ message: string }>; next: number };
    expect(logs.lines.at(-1)?.message).toMatch(/Studio pushed place\.json \+ world\.json/);
  });

  it('never writes anything but the two project documents', async () => {
    const r = await fetch(`${base}/studio/project`, {
      method: 'PUT',
      headers: { ...auth(), 'content-type': 'application/json' },
      body: JSON.stringify(bundle([{ path: 'src/server/x.server.ts', text: 'x' }])),
    });
    expect(r.status).toBe(400);
    expect(() => studioFiles(bundle([{ path: '../place.json', text: '{}' }]))).toThrow(/only world.json and place.json/);
    expect(() => studioFiles(bundle([{ path: 'place.json', text: 'not json' }]))).toThrow(/not valid JSON/);
  });

  it('keeps the newest lines and numbers them', () => {
    const ring = new LogRing(2);
    ring.push({ level: 'info', source: 's', message: 'a' });
    ring.push({ level: 'info', source: 's', message: 'b' });
    ring.push({ level: 'warn', source: 's', message: 'c' });
    expect(ring.since(0).lines.map((l) => l.message)).toEqual(['b', 'c']);
    expect(ring.since(2)).toMatchObject({ lines: [{ message: 'c', seq: 3 }], next: 3 });
  });

  it('leaves other paths alone', async () => {
    expect((await fetch(`${base}/ticket`)).status).toBe(418);
  });
});
