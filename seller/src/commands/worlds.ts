/**
 * `crossly worlds init` and `crossly worlds dev` — the local half of building a
 * Crossly Carnival experience (09-DEVELOPER-PLATFORM §2.3, roadmap P1-12).
 *
 *   crossly worlds init my-obby --template obby    scaffold a project from a template
 *   crossly worlds dev  my-obby                    run it on a local experience server, hot reload
 *
 * `dev` runs the SAME server the fleet runs (packages/experience-server: V8
 * isolates, 30 Hz replication, join tickets) on this machine. Tickets are
 * minted by a dev-only endpoint with a secret generated per session, so
 * nothing here can mint a ticket for a real server.
 *
 * The remote verbs (publish, versions, rollback, servers, logs) arrive with
 * the /v1/worlds API and are generated from the tool registry like every
 * other command.
 */
import { randomBytes } from 'node:crypto';
import { handleStudio, LogRing, type StudioBridge } from './worlds-studio-bridge.js';
import type { DebugApi, DebugBridgeDeps } from './worlds-studio-debug.js';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { watch, type FSWatcher } from 'node:fs';
import path from 'node:path';
import { CliError, EXIT } from '../exit.js';
import { note } from '../render/output.js';

const require = createRequire(import.meta.url);

/** Where @crossly/worlds keeps its project templates. */
export function templatesDir(): string {
  let pkg: string;
  try {
    pkg = require.resolve('@crossly/worlds/package.json');
  } catch {
    throw new CliError('@crossly/worlds is not installed next to the CLI; install it to scaffold Crossly Carnival projects', EXIT.failure, 'missing_dependency');
  }
  return path.join(path.dirname(pkg), 'templates');
}

export async function listTemplates(): Promise<string[]> {
  const entries = await readdir(templatesDir(), { withFileTypes: true });
  return entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
}

export interface InitOptions {
  dir: string;
  template: string;
  name?: string;
  force: boolean;
}

export async function worldsInit(o: InitOptions): Promise<number> {
  const templates = await listTemplates();
  if (!templates.includes(o.template)) {
    throw new CliError(`No template "${o.template}". Available: ${templates.join(', ')}`, EXIT.usage, 'usage');
  }
  const target = path.resolve(o.dir);
  const existing = await readdir(target).catch(() => [] as string[]);
  if (existing.length > 0 && !o.force) {
    throw new CliError(`${target} is not empty (use --force to scaffold into it anyway)`, EXIT.usage, 'usage');
  }
  await cp(path.join(templatesDir(), o.template), target, { recursive: true, force: o.force, errorOnExist: !o.force });
  const worldFile = path.join(target, 'world.json');
  const world = JSON.parse(await readFile(worldFile, 'utf8')) as Record<string, unknown>;
  world.name = (o.name ?? path.basename(target)).slice(0, 80);
  await writeFile(worldFile, `${JSON.stringify(world, null, 2)}\n`);
  note(`Created ${world.name} from the ${o.template} template in ${target}`);
  note(`Next: crossly worlds dev ${path.relative(process.cwd(), target) || '.'}`);
  return EXIT.ok;
}

export interface DevOptions {
  dir: string;
  port: number;
  host: string;
  /** Accept the web Studio (push the place it edits, read Output): a per-session key is printed. */
  studio?: boolean;
  /**
   * Studio's script debugger for the server scripts (implies --studio): breakpoints, stepping,
   * call stack, scopes and watches over the V8 inspector of each isolate (worlds-studio-debug.ts).
   * Local only: there is no kill timeout while debugging; a script running longer than the
   * watchdog is paused where it is instead.
   */
  debug?: boolean;
}

/** An empty project for `dev --studio` in a fresh folder: Studio pushes the real place.json. */
const BLANK_WORLD = { name: 'Studio playtest', maxPlayers: 50, tickRate: 30 };
const BLANK_PLACE = { format: 'crossly-place/1', services: { Workspace: { children: [{ class: 'SpawnLocation', name: 'Spawn', props: { Anchored: true, Size: [6, 1, 6] } }] } } };

interface ServerModule {
  runServer: (cfg: Record<string, unknown>, opts?: Record<string, unknown>) => Promise<{
    server: { health(): Record<string, unknown> };
    socket: { port: number; url: string };
    stop(): Promise<void>;
  }>;
  mintJoinTicket: (secret: string, claims: Record<string, unknown>, opts?: Record<string, unknown>) => string;
  loadProject: (dir: string) => Promise<{ files: string[] }>;
  DebugController?: new (opts?: { watchdogMs?: number }) => DebugApi;
  parseBreakpoints?: (raw: unknown) => unknown[];
}

async function loadServerModule(): Promise<ServerModule> {
  // Resolved at run time: the experience server is a separate package (it
  // carries the native isolate runtime), needed only by `worlds dev`.
  const spec = '@crosslister/experience-server';
  try {
    return (await import(spec)) as ServerModule;
  } catch (e) {
    throw new CliError(
      `crossly worlds dev needs the experience server (${spec}): ${(e as Error).message}`,
      EXIT.failure,
      'missing_dependency',
    );
  }
}

/** Dev ticket endpoint: GET /ticket?name=Ann → { url, ticket } for one local player. */
function ticketEndpoint(mod: ServerModule, secret: string, serverId: string, wsUrl: () => string, port: number, host: string, studio: StudioBridge | null): Promise<Server> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://local');
    res.setHeader('access-control-allow-origin', '*');
    if (url.pathname.startsWith('/studio/')) {
      void handleStudio(req, res, url, studio);
      return;
    }
    if (url.pathname !== '/ticket') {
      res.writeHead(404).end();
      return;
    }
    const name = (url.searchParams.get('name') ?? 'Player').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 32) || 'Player';
    const sub = `dev_${name.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20)}_${randomBytes(6).toString('base64url')}`;
    const age = url.searchParams.get('age') ?? 'adult';
    const rgn = (url.searchParams.get('region') ?? 'US').toUpperCase();
    try {
      const ticket = mod.mintJoinTicket(secret, { srv: serverId, sub, name, age, rgn });
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ url: wsUrl(), ticket, sub }));
    } catch (e) {
      res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: (e as Error).message }));
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}

export async function worldsDev(o: DevOptions): Promise<number> {
  const dir = path.resolve(o.dir);
  if (o.studio && !(await stat(path.join(dir, 'world.json')).catch(() => null))) {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'world.json'), `${JSON.stringify(BLANK_WORLD, null, 2)}
`);
    await writeFile(path.join(dir, 'place.json'), `${JSON.stringify(BLANK_PLACE, null, 2)}
`);
    note(`Created a blank project in ${dir} for Studio to fill`);
  }
  if (!(await stat(path.join(dir, 'world.json')).catch(() => null))) {
    throw new CliError(`${dir} has no world.json — run \`crossly worlds init\` first`, EXIT.usage, 'usage');
  }
  const mod = await loadServerModule();
  const secret = randomBytes(32).toString('base64url');
  const serverId = 'dev-local';
  const cfg = {
    ticketSecret: secret, serverId, projectDir: dir, port: o.port, heapMb: 256, watchdogMs: 2000,
    platformUrl: null, platformToken: null,
  };
  const logs = new LogRing();
  const log = (l: { level: string; source: string; message: string }): void => {
    logs.push(l);
    const tag = l.level === 'error' ? 'ERROR' : l.level === 'warn' ? 'warn ' : 'info ';
    process.stderr.write(`${tag} ${l.source}: ${l.message}\n`);
  };

  let debug: DebugBridgeDeps | null = null;
  if (o.debug) {
    if (!mod.DebugController || !mod.parseBreakpoints) {
      throw new CliError('this experience server has no script debugger; update @crosslister/experience-server', EXIT.failure, 'missing_dependency');
    }
    debug = { debug: new mod.DebugController({ watchdogMs: cfg.watchdogMs }), parseBreakpoints: mod.parseBreakpoints };
  }

  let running: Awaited<ReturnType<ServerModule['runServer']>> | null = null;
  let lastError: string | null = null;
  /** A start in flight: with the debugger it can sit at a breakpoint in a script's top level. */
  let starting: Promise<void> | null = null;
  const start = (): Promise<void> => (starting = startOnce().finally(() => {
    starting = null;
  }));
  const startOnce = async (): Promise<void> => {
    try {
      running = await mod.runServer(cfg, { log, host: o.host, localData: true, ...(debug ? { debug: debug.debug } : {}) });
      lastError = null;
      note(`Experience server on ${running.socket.url}`);
      logs.push({ level: 'info', source: 'server', message: `started on ${running.socket.url}` });
    } catch (e) {
      running = null;
      lastError = (e as Error).message;
      note(`Not running: ${lastError}`);
      logs.push({ level: 'error', source: 'server', message: `not running: ${lastError}` });
    }
  };
  await start();
  const ticketsAt = `http://${o.host === '0.0.0.0' ? '127.0.0.1' : o.host}:${o.port + 1}`;
  const bridge: StudioBridge | null = o.studio
    ? {
        key: randomBytes(18).toString('base64url'),
        dir,
        logs,
        status: () => ({ name: path.basename(dir), serverUrl: running?.socket.url ?? '', ticketsAt, running: !!running, error: lastError, debug: !!debug }),
        debug,
      }
    : null;
  /** Before a reload: a script paused (or about to pause) in the old server lets go, so its start can finish and be stopped. */
  const settle = async (): Promise<void> => {
    if (debug && starting) await debug.debug.release();
    await starting;
  };
  const tickets = await ticketEndpoint(mod, secret, serverId, () => running?.socket.url ?? '', o.port + 1, o.host, bridge);
  note(`Join tickets: ${ticketsAt}/ticket?name=You`);
  if (bridge) note(`Studio link (paste into Studio → Test → Local server; keep it private): ${ticketsAt}#${bridge.key}`);
  if (debug) note('Script debugger on: set breakpoints in Studio (click a line number), then Debugger panel. No kill timeout while debugging — a runaway script is paused instead.');
  note(`Play in the browser (local web build): http://localhost:5173/play/dev?server=${encodeURIComponent(ticketsAt)}`);
  note('Watching for changes. Ctrl+C to stop.');

  let pending: ReturnType<typeof setTimeout> | null = null;
  let watchers: FSWatcher[] = [];
  const rewatch = (): void => {
    for (const w of watchers) w.close();
    watchers = [watch(dir, { recursive: true }, (_ev, file) => {
      if (!file || /(^|[\\/])(node_modules|\.git|\.crossly)([\\/]|$)/.test(String(file))) return;
      if (pending) clearTimeout(pending);
      pending = setTimeout(() => {
        pending = null;
        void (async () => {
          note(`Changed: ${file} — reloading`);
          await settle();
          await running?.stop();
          await start();
        })();
      }, 150);
    })];
  };
  rewatch();

  await new Promise<void>((resolve) => {
    const stop = (): void => {
      for (const w of watchers) w.close();
      tickets.close();
      void settle().then(() => running?.stop()).then(() => resolve());
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
  return EXIT.ok;
}

export const WORLDS_HELP = `crossly worlds — build games on Crossly Carnival

  crossly worlds init [dir] [--template obby] [--name "My Obby"] [--force]
  crossly worlds dev  [dir] [--port 7350] [--host 127.0.0.1] [--studio] [--debug]
  crossly worlds import-mesh <experience-id> <file.glb> [--place <place-id>] [--parent <node-id>]
                     [--name "Statue"] [--collision Hull|Box] [--at x,y,z] [--check]

  crossly worlds data get|set|list|versions|delete|increment|stores|usage --experience-id … --store … --key …
  crossly worlds data ordered-top --store Wins   ·   crossly worlds data memory-peek --queue matchmaking

  crossly worlds analytics <experience-id> --report overview|engagement|retention|monetization|funnels|economy|performance|custom [--from --to]
  crossly worlds analytics query <experience-id> --name boss_defeated --agg players --group-by boss
  crossly worlds config get|versions <experience-id>   ·   crossly worlds config set <experience-id> walkSpeed=20 mode=\"hard\"
  crossly worlds config rollback <experience-id> --version 3
  crossly worlds experiments list|create|results|start|stop|ship <experience-id> …   (--experiment-id, --variant)
  crossly worlds events list|create|update|cancel <experience-id> …   ·   crossly worlds alerts list|settings|configure|ack <experience-id>
  crossly worlds audit <experience-id>

init   scaffolds a project: world.json, place.json, src/server/*.server.ts
dev    runs the project on a local experience server (the same one the fleet
       runs), reloads on every save, and serves dev join tickets at
       http://127.0.0.1:<port+1>/ticket?name=You for local clients and bots.
       DataStores, OrderedStores, MemoryStores and Messaging work locally
       (saved in .crossly/data.json, kept across reloads, never published)
       --debug turns on Carnival Studio's script debugger (implies --studio): breakpoints,
       conditional breakpoints, logpoints, stepping, call stack, scopes, watches
       --studio lets Carnival Studio on the web push the place it edits and read Output
       (prints a link with a per-session key; an empty folder gets a blank project)

The project's server scripts run in V8 isolates with the production limits:
a script that loops forever is stopped by the watchdog and named in the log.
`;
