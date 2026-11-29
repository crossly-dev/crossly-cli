import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { handleStudio, LogRing, type StudioBridge } from '../commands/worlds-studio-bridge.js';
import type { DebugApi } from '../commands/worlds-studio-debug.js';

/** A DebugController stand-in that records what the bridge asked of it. */
function fakeDebug(): DebugApi & { calls: unknown[][] } {
  const calls: unknown[][] = [];
  return {
    calls,
    state: () => ({ attached: true, paused: null, breakpoints: [], resolved: [], pauseOnErrors: 'none', scripts: ['ServerScripts.Main'], next: 0 }),
    eventsSince: async (after, waitMs) => {
      calls.push(['events', after, waitMs]);
      return { events: [{ seq: after + 1, kind: 'resumed' }], next: after + 1 };
    },
    setBreakpoints: async (list) => {
      calls.push(['breakpoints', list]);
      return list.map((b) => ({ id: (b as { id: string }).id, line: 4, locations: 1 }));
    },
    setPauseOnErrors: async (m) => {
      calls.push(['pauseOnErrors', m]);
    },
    command: async (a) => {
      calls.push(['command', a]);
      if (a === 'stepOver') throw Object.assign(new Error('not paused'), { status: 409 });
    },
    evaluate: async (e, f) => {
      calls.push(['evaluate', e, f]);
      return { value: { type: 'number', description: '42' } };
    },
    properties: async (id) => [{ name: 'v', value: { type: 'number', description: id } }],
    release: async () => undefined,
  };
}

const parseBreakpoints = (raw: unknown): unknown[] => {
  if (!Array.isArray(raw)) throw Object.assign(new Error('breakpoints must be an array'), { status: 400 });
  return raw;
};

describe('studio bridge — script debugger', () => {
  let server: Server;
  let base: string;
  let bridge: StudioBridge;
  let debug: ReturnType<typeof fakeDebug>;

  beforeEach(async () => {
    debug = fakeDebug();
    bridge = {
      key: 'k'.repeat(24), dir: '.', logs: new LogRing(3),
      status: () => ({ name: 'p', serverUrl: 'ws://x', ticketsAt: 'http://t', running: true, error: null, debug: true }),
      debug: { debug, parseBreakpoints },
    };
    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://local');
      void handleStudio(req, res, url, bridge);
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  afterEach(async () => {
    await new Promise<void>((r) => server.close(() => r()));
  });

  const auth = { authorization: `Bearer ${'k'.repeat(24)}`, 'content-type': 'application/json' };
  const post = (p: string, body: unknown, method = 'POST') => fetch(`${base}/studio/debug${p}`, { method, headers: auth, body: JSON.stringify(body) });

  it('needs the Studio key', async () => {
    expect((await fetch(`${base}/studio/debug/state`)).status).toBe(401);
    expect((await fetch(`${base}/studio/debug/state`, { headers: auth })).status).toBe(200);
  });

  it('allows POST in the CORS preflight', async () => {
    const r = await fetch(`${base}/studio/debug/command`, { method: 'OPTIONS' });
    expect(r.headers.get('access-control-allow-methods')).toContain('POST');
  });

  it('sets breakpoints and the error mode, and reports where they landed', async () => {
    const r = await post('/breakpoints', { breakpoints: [{ id: 'b1', script: 'ServerScripts.Main', line: 3 }], pauseOnErrors: 'all' }, 'PUT');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ resolved: [{ id: 'b1', line: 4, locations: 1 }] });
    expect(debug.calls).toContainEqual(['pauseOnErrors', 'all']);
    expect((await post('/breakpoints', { pauseOnErrors: 'sometimes' }, 'PUT')).status).toBe(400);
    expect((await post('/breakpoints', { breakpoints: 'x' }, 'PUT')).status).toBe(400);
  });

  it('runs step commands and passes the controller refusal through', async () => {
    expect((await post('/command', { action: 'resume' })).status).toBe(200);
    const r = await post('/command', { action: 'stepOver' });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'not paused' });
    expect((await post('/command', { action: 'jump' })).status).toBe(400);
  });

  it('evaluates watches, expands objects and long-polls events', async () => {
    expect(await (await post('/evaluate', { expression: 'x', callFrameId: 'f1' })).json()).toEqual({ value: { type: 'number', description: '42' } });
    expect(debug.calls).toContainEqual(['evaluate', 'x', 'f1']);
    expect((await post('/evaluate', {})).status).toBe(400);
    expect(await (await post('/properties', { objectId: 'o9' })).json()).toEqual({ properties: [{ name: 'v', value: { type: 'number', description: 'o9' } }] });
    const ev = await (await fetch(`${base}/studio/debug/events?after=5&wait=99`, { headers: auth })).json();
    expect(ev).toEqual({ events: [{ seq: 6, kind: 'resumed' }], next: 6 });
    expect(debug.calls).toContainEqual(['events', 5, 25_000]);
  });

  it('says how to turn the debugger on when it is off', async () => {
    bridge.debug = null;
    const r = await fetch(`${base}/studio/debug/state`, { headers: auth });
    expect(r.status).toBe(404);
    expect((await r.json()).error).toMatch(/--debug/);
  });

  it('rejects a body that is not JSON', async () => {
    const r = await fetch(`${base}/studio/debug/evaluate`, { method: 'POST', headers: auth, body: '{nope' });
    expect(r.status).toBe(400);
  });
});
