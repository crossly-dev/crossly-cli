/**
 * `crossly mcp install` — wire Crossly into an AI client in one command.
 *
 * ── WHAT IT REPLACES ─────────────────────────────────────────────────
 * The MCP server works today and almost nobody will ever run it, because the
 * setup is: find your client's config file, know its JSON shape, mint a PAT in
 * a web app, paste it in, restart. Five steps across three applications, and
 * the error for getting any of them wrong is a tool list that is silently
 * empty.
 *
 * ── WHY A PAT RATHER THAN THE SESSION ────────────────────────────────
 * `crossly login` stores a token that expires and is refreshed in-process. An
 * MCP client reads its config once and holds it for weeks, so handing it that
 * token would produce an integration that works today and dies quietly on
 * Thursday. A PAT is the right credential for something that cannot refresh —
 * and it shows up in Settings as its own revocable entry, which a stolen
 * config file should.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import { envToken } from '../auth/store.js';
import { apiBase, webBase } from '../client.js';
import { CliError, EXIT } from '../exit.js';
import { type Format, note, printResult } from '../render/output.js';
import { CLI_SCOPES } from '../scopes.js';
import { callTool, requireTool } from './run-tool.js';

interface ClientTarget {
  id: string;
  label: string;
  /** Config path per platform. */
  path: () => string | null;
}

const TARGETS: ClientTarget[] = [
  {
    id: 'claude',
    label: 'Claude Desktop',
    path: () => {
      if (process.platform === 'darwin') {
        return join(homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
      }
      if (process.platform === 'win32') {
        const appData = process.env.APPDATA;
        return appData ? join(appData, 'Claude', 'claude_desktop_config.json') : null;
      }
      return join(homedir(), '.config', 'Claude', 'claude_desktop_config.json');
    },
  },
  {
    id: 'cursor',
    label: 'Cursor',
    path: () => join(homedir(), '.cursor', 'mcp.json'),
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    path: () => join(homedir(), '.claude.json'),
  },
];

export interface McpInstallOptions {
  client?: string;
  format: Format;
  /** Use this token instead of minting one. */
  token?: string;
  /** Show the config without writing it. */
  print?: boolean;
}

export async function mcpInstall(opts: McpInstallOptions): Promise<number> {
  const target = opts.client
    ? TARGETS.find((t) => t.id === opts.client)
    : TARGETS.find((t) => {
        const p = t.path();
        return p !== null && existsSync(p);
      });

  if (!target) {
    throw new CliError(
      opts.client
        ? `Unknown client "${opts.client}". Known: ${TARGETS.map((t) => t.id).join(', ')}.`
        : `No supported client config found. Pass --client (${TARGETS.map((t) => t.id).join(', ')}).`,
      EXIT.usage,
      'unknown_client',
    );
  }

  const configPath = target.path();
  if (!configPath) {
    throw new CliError(`Cannot locate ${target.label}'s config on this platform.`, EXIT.failure);
  }

  const token = opts.token ?? (await mintToken());

  const entry = {
    command: 'npx',
    args: ['-y', '@crossly/mcp'],
    env: {
      CROSSLY_PAT: token,
      // Written explicitly so a staging install does not silently talk to
      // production the first time someone copies this config to another box.
      CROSSLY_API_BASE_URL: apiBase(token),
    },
  };

  if (opts.print) {
    printResult({ client: target.id, path: configPath, mcpServers: { crossly: entry } }, opts.format);
    return EXIT.ok;
  }

  // Merge, never overwrite. These files hold every OTHER MCP server the person
  // has set up, and replacing the file would silently remove them.
  let config: Record<string, unknown> = {};
  if (existsSync(configPath)) {
    try {
      config = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>;
    } catch (err) {
      throw new CliError(
        `${configPath} is not valid JSON, so it cannot be merged safely: ${(err as Error).message}`,
        EXIT.failure,
        'config_unparseable',
      );
    }
  }

  const servers = (config.mcpServers ?? {}) as Record<string, unknown>;
  const replacing = servers.crossly !== undefined;
  config.mcpServers = { ...servers, crossly: entry };

  mkdirSync(dirname(configPath), { recursive: true });
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');

  if (opts.format === 'table') {
    note(`${replacing ? 'Updated' : 'Added'} "crossly" in ${target.label}.`);
    note(configPath);
    note('');
    note(`Restart ${target.label} to pick it up.`);
  } else {
    printResult({ client: target.id, path: configPath, replaced: replacing }, opts.format);
  }
  return EXIT.ok;
}

/**
 * Get a long-lived PAT for the MCP client.
 *
 * Named after the machine so a seller looking at Settings later can tell which
 * token belongs to which laptop — an unlabelled list of tokens is one nobody
 * dares revoke.
 *
 * Two paths, because the API allows exactly two:
 *  - `CROSSLY_PAT` holds a PAT: mint a child PAT with it (`create_pat`; a PAT may mint scopes it holds itself).
 *  - a `crossly login` session: its token is an Atlas app access token, and app tokens may never mint PATs
 *    (api-kit lib/pat/refusals.ts patMintRefusal). So open the token page in the browser with the name and the
 *    CLI's scopes filled in, and read the token the seller creates there and pastes back (`--token` skips this).
 */
async function mintToken(): Promise<string> {
  const { hostname } = await import('node:os');
  const name = `MCP — ${hostname()}`;
  const pat = envToken();
  if (pat && /^crossly_pat_/.test(pat)) return mintWithPat(name);
  return tokenFromBrowser(name);
}

async function mintWithPat(name: string): Promise<string> {
  const created = (await callTool(requireTool('create_pat'), {
    name,
    // Required by the endpoint, and the same set `crossly login` asks for: an
    // MCP server that could do less than the CLI is a difference nobody would
    // predict from the outside. A PAT can only mint scopes it holds.
    scopes: CLI_SCOPES,
  })) as { token?: string; secret?: string } | null;

  const token = created?.token ?? created?.secret;
  if (!token) {
    throw new CliError(
      'Could not mint a token for the MCP client. Create one in Settings → API & developers → Personal access tokens and pass it with --token.',
      EXIT.failure,
      'pat_mint_failed',
    );
  }
  return token;
}

const PAT_SHAPE = /^crossly_pat_(live|test)_\S+$/;

/** The token page, prefilled (web pages/settings/api/NewTokenPage.tsx reads `name` and `scopes`). */
export function newTokenUrl(name: string, scopes: readonly string[] = CLI_SCOPES): string {
  const q = new URLSearchParams({ name, scopes: scopes.join(',') });
  return `${webBase()}/settings/api/tokens/new?${q.toString()}`;
}

async function tokenFromBrowser(name: string): Promise<string> {
  const url = newTokenUrl(name);
  if (!process.stdin.isTTY) {
    throw new CliError(
      `A crossly login session cannot mint a personal access token. Create one at ${url} and run ` +
        '`crossly mcp install --token <crossly_pat_…>`.',
      EXIT.usage,
      'token_required',
    );
  }
  note('An MCP client needs a personal access token (your login session cannot mint one).');
  note(`Opening ${url}`);
  note('Create the token there (name and scopes are filled in), copy it, and paste it here.');
  openBrowser(url);
  const { createInterface } = await import('node:readline/promises');
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const answer = (await rl.question('Token: ')).trim();
      if (PAT_SHAPE.test(answer)) return answer;
      note('That is not a personal access token (it starts with crossly_pat_live_ or crossly_pat_test_).');
    }
  } finally {
    rl.close();
  }
  throw new CliError('No token pasted. Run again, or pass --token.', EXIT.usage, 'token_required');
}

/** Best effort: the URL is printed either way. */
function openBrowser(url: string): void {
  const [cmd, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '""', url.replace(/&/g, '^&')]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];
  try {
    const child = spawn(cmd, args as string[], {
      stdio: 'ignore',
      detached: true,
      windowsVerbatimArguments: process.platform === 'win32',
    });
    child.on('error', () => {
      // No opener (a headless box): the URL is already on screen.
    });
    child.unref();
  } catch {
    // Same: printing the URL is the fallback.
  }
}
