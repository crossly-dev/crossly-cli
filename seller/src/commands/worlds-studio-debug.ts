/**
 * The script debugger endpoints of `crossly worlds dev --studio --debug`
 * (docs/creator/04 §5 "Debugger"), on the same keyed Studio bridge as
 * /studio/project and /studio/logs (worlds-studio-bridge.ts checks the key
 * before anything here runs).
 *
 *   GET  /studio/debug/state                       → DebugState (attached, paused + frames, breakpoints + where they landed)
 *   GET  /studio/debug/events?after=<seq>&wait=<s> → { events, next }   long poll, wait ≤ 25 s
 *   PUT  /studio/debug/breakpoints   { breakpoints: [{ id, script, kind?, line, condition?, logMessage?, enabled? }],
 *                                      pauseOnErrors?: "none" | "all" } → { resolved }
 *   POST /studio/debug/command       { action: resume | stepOver | stepInto | stepOut | pause }
 *   POST /studio/debug/evaluate      { expression, callFrameId? } → { value, error? }   watch expressions
 *   POST /studio/debug/properties    { objectId } → { properties }                       scopes / object expansion
 *
 * The controller (experience-server debug/controller.ts) is resolved from the
 * experience server package at run time, like the rest of `worlds dev`, so
 * the CLI keeps no static dependency on the native isolate runtime.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';

/** The DebugController surface the bridge drives (structural: the CLI does not import the server package). */
export interface DebugApi {
  state(): unknown;
  eventsSince(after: number, waitMs?: number): Promise<{ events: unknown[]; next: number }>;
  setBreakpoints(list: unknown[]): Promise<unknown[]>;
  setPauseOnErrors(mode: 'none' | 'all'): Promise<void>;
  command(action: 'resume' | 'stepOver' | 'stepInto' | 'stepOut' | 'pause'): Promise<void>;
  evaluate(expression: string, callFrameId?: string): Promise<unknown>;
  properties(objectId: string): Promise<unknown>;
  /** Let a paused (or about-to-pause) server go: skip every pause and resume — before a reload or exit. */
  release(): Promise<void>;
}

export interface DebugBridgeDeps {
  debug: DebugApi;
  /** parseBreakpoints from the server package: validates the wire shape (throws with a status). */
  parseBreakpoints(raw: unknown): unknown[];
}

const MAX_BODY = 256 * 1024;
const ACTIONS = new Set(['resume', 'stepOver', 'stepInto', 'stepOut', 'pause']);

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body));
}

function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}

async function json(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > MAX_BODY) fail(413, 'request body is too large');
    chunks.push(c as Buffer);
  }
  let v: unknown;
  try {
    v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    fail(400, 'body is not valid JSON');
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(400, 'body must be a JSON object');
  return v as Record<string, unknown>;
}

/** Handle /studio/debug/*. The caller has already checked the Studio key. */
export async function handleStudioDebug(req: IncomingMessage, res: ServerResponse, url: URL, deps: DebugBridgeDeps | null): Promise<void> {
  if (!deps) {
    send(res, 404, { error: 'The debugger is off. Restart with: crossly worlds dev <dir> --studio --debug' });
    return;
  }
  const { debug } = deps;
  const route = `${req.method} ${url.pathname.slice('/studio/debug'.length)}`;
  try {
    switch (route) {
      case 'GET /state':
        send(res, 200, debug.state());
        return;
      case 'GET /events': {
        const after = Number(url.searchParams.get('after') ?? 0);
        const wait = Math.min(Math.max(Number(url.searchParams.get('wait') ?? 0), 0), 25);
        send(res, 200, await debug.eventsSince(Number.isFinite(after) ? after : 0, Number.isFinite(wait) ? wait * 1000 : 0));
        return;
      }
      case 'PUT /breakpoints': {
        const b = await json(req);
        if (b.pauseOnErrors !== undefined) {
          if (b.pauseOnErrors !== 'none' && b.pauseOnErrors !== 'all') fail(400, 'pauseOnErrors is "none" or "all"');
          await debug.setPauseOnErrors(b.pauseOnErrors);
        }
        const resolved = b.breakpoints === undefined ? [] : await debug.setBreakpoints(deps.parseBreakpoints(b.breakpoints));
        send(res, 200, { resolved });
        return;
      }
      case 'POST /command': {
        const b = await json(req);
        if (typeof b.action !== 'string' || !ACTIONS.has(b.action)) fail(400, `action is one of ${[...ACTIONS].join(', ')}`);
        await debug.command(b.action as Parameters<DebugApi['command']>[0]);
        send(res, 200, { ok: true });
        return;
      }
      case 'POST /evaluate': {
        const b = await json(req);
        if (typeof b.expression !== 'string') fail(400, 'expression is required');
        if (b.callFrameId !== undefined && typeof b.callFrameId !== 'string') fail(400, 'callFrameId must be a string');
        send(res, 200, await debug.evaluate(b.expression, b.callFrameId as string | undefined));
        return;
      }
      case 'POST /properties': {
        const b = await json(req);
        if (typeof b.objectId !== 'string') fail(400, 'objectId is required');
        send(res, 200, { properties: await debug.properties(b.objectId) });
        return;
      }
      default:
        send(res, 404, { error: 'not found' });
    }
  } catch (e) {
    const status = (e as { status?: number }).status;
    send(res, typeof status === 'number' && status >= 400 && status < 600 ? status : 500, { error: (e as Error).message });
  }
}
