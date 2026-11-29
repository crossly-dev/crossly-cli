/**
 * The Studio bridge of `crossly worlds dev --studio` (docs/creator/04 §6
 * "Play here / Play"): the web Studio at crossly.net pushes the place it is
 * editing to the creator's own experience server and reads its Output.
 *
 *   GET  /studio/hello              → { name, serverUrl, ticketsAt, running, error }
 *   PUT  /studio/project            { format: "crossly-worlds-project/1", files: [world.json, place.json] } → { ok, files }
 *   GET  /studio/logs?after=<seq>   → { lines: [{ seq, t, level, source, message }], next }
 *   …    /studio/debug/*            the script debugger, with --debug (worlds-studio-debug.ts)
 *
 * Every call needs `Authorization: Bearer <studio key>` — a key minted per dev
 * session and printed once in the terminal — because the endpoint listens on
 * localhost and any web page could otherwise overwrite the project. Only
 * world.json and place.json are written (Studio projects keep scripts inline);
 * src/ is never touched. Chrome's Private Network Access preflight is answered
 * so an https page may reach 127.0.0.1.
 */
import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { handleStudioDebug, type DebugBridgeDeps } from './worlds-studio-debug.js';

export const STUDIO_PROJECT_FORMAT = 'crossly-worlds-project/1';
const MAX_BODY = 16 * 1024 * 1024;
const WRITABLE = new Set(['world.json', 'place.json']);

export interface DevLogLine {
  seq: number;
  t: string;
  level: string;
  source: string;
  message: string;
}

/** The last N log lines of the dev server, numbered so Studio can poll for what is new. */
export class LogRing {
  private lines: DevLogLine[] = [];
  private seq = 0;
  constructor(private readonly max = 500) {}

  push(l: { level: string; source: string; message: string }): DevLogLine {
    const line = { seq: ++this.seq, t: new Date().toISOString(), level: l.level, source: l.source, message: String(l.message).slice(0, 4000) };
    this.lines.push(line);
    if (this.lines.length > this.max) this.lines.splice(0, this.lines.length - this.max);
    return line;
  }

  since(after: number): { lines: DevLogLine[]; next: number } {
    return { lines: this.lines.filter((l) => l.seq > after), next: this.seq };
  }
}

export interface StudioBridge {
  key: string;
  dir: string;
  logs: LogRing;
  status(): { name: string; serverUrl: string; ticketsAt: string; running: boolean; error: string | null; debug?: boolean };
  /** `--debug`: the script debugger's endpoints (/studio/debug/*, worlds-studio-debug.ts). */
  debug?: DebugBridgeDeps | null;
}

function keyMatches(header: string | undefined, key: string): boolean {
  const m = /^Bearer\s+(\S+)$/.exec(header ?? '');
  if (!m) return false;
  const a = Buffer.from(m[1]!);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > MAX_BODY) throw Object.assign(new Error('the project is larger than 16 MB'), { status: 413 });
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Validate a pushed bundle and return the files to write. Throws with a status for the reply. */
export function studioFiles(raw: unknown): Array<{ path: string; text: string }> {
  const bad = (m: string): never => {
    throw Object.assign(new Error(m), { status: 400 });
  };
  if (!raw || typeof raw !== 'object') bad('body must be a project bundle');
  const b = raw as { format?: unknown; files?: unknown };
  if (b.format !== STUDIO_PROJECT_FORMAT) bad(`format must be "${STUDIO_PROJECT_FORMAT}"`);
  if (!Array.isArray(b.files) || b.files.length === 0) bad('files must be a non-empty array');
  const out: Array<{ path: string; text: string }> = [];
  for (const f of b.files as Array<{ path?: unknown; text?: unknown }>) {
    if (typeof f?.path !== 'string' || !WRITABLE.has(f.path)) bad(`only world.json and place.json can be pushed from Studio (got ${JSON.stringify(f?.path)})`);
    if (typeof f.text !== 'string') bad(`${String(f.path)}: text must be a string`);
    try {
      JSON.parse(f.text as string);
    } catch {
      bad(`${String(f.path)} is not valid JSON`);
    }
    out.push({ path: f.path as string, text: f.text as string });
  }
  if (!out.some((f) => f.path === 'place.json')) bad('place.json is missing');
  return out;
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body));
}

/** Handle a /studio/* request. Returns false for any other path. */
export async function handleStudio(req: IncomingMessage, res: ServerResponse, url: URL, bridge: StudioBridge | null): Promise<boolean> {
  if (!url.pathname.startsWith('/studio/')) return false;
  res.setHeader('access-control-allow-headers', 'authorization, content-type');
  res.setHeader('access-control-allow-methods', 'GET, PUT, POST, OPTIONS');
  if (req.headers['access-control-request-private-network'] === 'true') res.setHeader('access-control-allow-private-network', 'true');
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return true;
  }
  if (!bridge) {
    send(res, 404, { error: 'Start the dev server with --studio to connect Studio: crossly worlds dev <dir> --studio' });
    return true;
  }
  if (!keyMatches(req.headers.authorization, bridge.key)) {
    send(res, 401, { error: 'Wrong or missing Studio key — copy the link `crossly worlds dev --studio` printed.' });
    return true;
  }
  if (url.pathname.startsWith('/studio/debug/')) {
    await handleStudioDebug(req, res, url, bridge.debug ?? null);
    return true;
  }
  try {
    if (req.method === 'GET' && url.pathname === '/studio/hello') {
      send(res, 200, bridge.status());
    } else if (req.method === 'GET' && url.pathname === '/studio/logs') {
      const after = Number(url.searchParams.get('after') ?? 0);
      send(res, 200, bridge.logs.since(Number.isFinite(after) ? after : 0));
    } else if (req.method === 'PUT' && url.pathname === '/studio/project') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(await readBody(req));
      } catch (e) {
        if ((e as { status?: number }).status) throw e;
        throw Object.assign(new Error('body is not valid JSON'), { status: 400 });
      }
      const files = studioFiles(parsed);
      for (const f of files) await writeFile(path.join(bridge.dir, f.path), f.text.endsWith('\n') ? f.text : `${f.text}\n`);
      bridge.logs.push({ level: 'info', source: 'studio', message: `Studio pushed ${files.map((f) => f.path).join(' + ')}` });
      send(res, 200, { ok: true, files: files.map((f) => f.path) });
    } else {
      send(res, 404, { error: 'not found' });
    }
  } catch (e) {
    send(res, (e as { status?: number }).status ?? 500, { error: (e as Error).message });
  }
  return true;
}
