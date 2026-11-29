/**
 * `--help` must never touch the network.
 *
 * ── THE BUG THIS PINS ────────────────────────────────────────────────
 * Help was handled per-branch in the workflow dispatcher and two branches were
 * missed, so `crossly inventory export --help` authenticated, called the API
 * and exited 4 — "not signed in" — for someone asking what the command does.
 * The person most likely to type `--help` is the one who has not logged in
 * yet, which makes this the worst possible command to require a session.
 *
 * Asserted by running the WHOLE CLI — `run(argv)`, the exact function the
 * published bin (index.ts) calls and exits with — with no credentials, an
 * unreachable API base, and `fetch` replaced by one that fails the test. A
 * unit test of one dispatcher branch would not catch a new branch forgetting
 * the check, which is exactly how this happened; `run` goes through all of
 * them.
 *
 * In-process, not a spawn of dist/index.js: the spawn needed a full build of
 * mcp and this package before every test run, and a 15 s budget per call
 * that a loaded box could still cross.
 */
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { run } from '../main.js';

let out: string[];
let network: string[];

beforeEach(() => {
  out = [];
  network = [];
  const capture = (s: string | Uint8Array): boolean => {
    out.push(String(s));
    return true;
  };
  vi.spyOn(process.stdout, 'write').mockImplementation(capture);
  vi.spyOn(process.stderr, 'write').mockImplementation(capture);
  // Any network call is a failure by construction: recorded, then thrown.
  vi.stubGlobal('fetch', (input: unknown) => {
    network.push(String(input));
    throw new Error(`network called: ${String(input)}`);
  });
  // No token, no config, and an API base that cannot resolve.
  vi.stubEnv('CROSSLY_PAT', '');
  vi.stubEnv('CROSSLY_CONFIG_DIR', join(__dirname, '__no_such_config__'));
  vi.stubEnv('CROSSLY_API_BASE_URL', 'http://127.0.0.1:1/api');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function runHelp(args: string[]): Promise<{ code: number; text: string }> {
  const code = await run([...args, '--help']);
  return { code, text: out.join('') };
}

describe('--help works with no credentials and no network', () => {
  it.each([
    ['logs'],
    ['listings', 'publish'],
    ['orders', 'ship'],
    ['dev'],
    ['inventory', 'import'],
    ['inventory', 'export'],
    ['mcp', 'install'],
  ])('crossly %s %s --help', async (...args) => {
    const { code, text } = await runHelp(args.filter(Boolean));
    expect(network, 'help reached the network').toEqual([]);
    expect(code, `exited ${code} — help should never authenticate:\n${text}`).toBe(0);
    expect(text.length).toBeGreaterThan(20);
  });

  it('also works for a generated command', async () => {
    const { code } = await runHelp(['orders', 'list']);
    expect(network).toEqual([]);
    expect(code).toBe(0);
  });

  it('and for the global help', async () => {
    const { code } = await runHelp([]);
    expect(network).toEqual([]);
    expect(code).toBe(0);
  });
});
