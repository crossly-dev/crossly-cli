/**
 * `crossly login` is Atlas's createCliLogin bound to Crossly: client `crossly-cli`, `openid offline_access`
 * on top of the API scopes, no RFC 8707 resource (the client's default_resource is the API), the session in
 * ~/.crossly/auth.json (a file from before keeps working). Never the legacy /oauth relay.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { atlasIssuer, atlasScope, cliLogin } from '../auth/login.js';
import { authPath, readAuth } from '../auth/store.js';
import { loginMode } from '../commands/auth-commands.js';

const ISSUER = 'https://crossly.net/atlas';
const WEB = 'https://crossly.net';
const API = 'https://crossly.net/api';
type Call = { url: string; method: string; body: URLSearchParams };
let calls: Call[] = [];
let dir: string;

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });

/** Answers by what a request IS (method + grant), not by the path the helper happens to use. */
const atlas: typeof fetch = vi.fn(async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method ?? 'GET').toUpperCase();
  const body = new URLSearchParams(typeof init?.body === 'string' ? init.body : init?.body ? String(init.body) : '');
  calls.push({ url, method, body });
  if (method === 'GET') {
    return json({
      issuer: ISSUER,
      authorization_endpoint: `${ISSUER}/oauth2/authorize`,
      token_endpoint: `${ISSUER}/oauth2/token`,
      device_authorization_endpoint: `${ISSUER}/oauth2/device_authorization`,
      revocation_endpoint: `${ISSUER}/oauth2/revoke`,
    });
  }
  const grant = body.get('grant_type');
  if (grant) return json({ access_token: `eyJ.atlas.${grant.slice(-12)}`, refresh_token: 'rt-2', expires_in: 28800, token_type: 'Bearer' });
  if (body.get('token')) return new Response(null, { status: 200 });
  return json({ device_code: 'dc', user_code: 'ABCD-EFGH', verification_uri: `${ISSUER}/oauth2/device`, interval: 1, expires_in: 600 });
}) as typeof fetch;

const ctx = () => ({ webBase: WEB, apiBase: API, fetch: atlas, sleep: async () => undefined, open: () => undefined });

beforeEach(() => {
  calls = [];
  dir = mkdtempSync(join(tmpdir(), 'crossly-cli-'));
  process.env.CROSSLY_CONFIG_DIR = dir;
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete process.env.CROSSLY_ATLAS_ISSUER;
  delete process.env.CROSSLY_CONFIG_DIR;
  rmSync(dir, { recursive: true, force: true });
});

describe('the issuer and scopes', () => {
  it('is the web origin’s /atlas mount, overridable for a staging instance', () => {
    expect(atlasIssuer('https://crossly.net')).toBe(ISSUER);
    expect(atlasIssuer('https://crossly.net/')).toBe(ISSUER);
    process.env.CROSSLY_ATLAS_ISSUER = 'https://staging.example/atlas/';
    expect(atlasIssuer('https://crossly.net')).toBe('https://staging.example/atlas');
  });

  it('asks for openid + offline_access first, and never a scope twice', () => {
    expect(atlasScope(['openid', 'inventory:read'])).toEqual(['openid', 'offline_access', 'inventory:read']);
  });

  it('`--device` forces the device flow; otherwise Atlas picks loopback when a browser can open', () => {
    expect(loginMode({ device: true })).toBe('device');
    vi.stubEnv('CI', '1');
    expect(loginMode({})).toBe('device');
    vi.unstubAllEnvs();
  });
});

describe('device sign-in', () => {
  it('signs in at Atlas as crossly-cli for the API, and stores the session in auth.json', async () => {
    const auth = await cliLogin({ ...ctx(), mode: 'device' });
    await auth.login();
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts.length).toBeGreaterThanOrEqual(2);
    for (const p of posts) {
      expect(p.url.startsWith(`${ISSUER}/`)).toBe(true);
      expect(p.body.get('client_id')).toBe('crossly-cli');
    }
    const start = posts.find((p) => !p.body.get('grant_type'))!;
    expect(start.body.get('scope')!.split(' ').slice(0, 2)).toEqual(['openid', 'offline_access']);
    // The client's default_resource names the API (spec v6 O-5): nothing to send.
    expect(start.body.get('resource')).toBeNull();
    expect(calls.some((c) => c.url.includes('/api/oauth/'))).toBe(false);

    const stored = readAuth()!;
    expect(stored.accessToken.startsWith('eyJ.atlas.')).toBe(true);
    expect(stored).toMatchObject({ refreshToken: 'rt-2', baseUrl: API, issuer: ISSUER, clientId: 'crossly-cli' });
  });
});

describe('a stored session', () => {
  it('a file from before (no issuer recorded) is used as is, with no network call', async () => {
    writeFileSync(authPath(), JSON.stringify({ accessToken: 'eyJ.old', refreshToken: 'rt-1', expiresAt: Date.now() + 3_600_000, baseUrl: API }));
    const auth = await cliLogin(ctx());
    expect(await auth.getAccessToken()).toBe('eyJ.old');
    expect(calls).toHaveLength(0);
  });

  it('an expiring token is refreshed at Atlas, and the file keeps its API base', async () => {
    writeFileSync(authPath(), JSON.stringify({ accessToken: 'eyJ.old', refreshToken: 'rt-1', expiresAt: Date.now() + 1_000, baseUrl: API }));
    const auth = await cliLogin(ctx());
    expect(await auth.getAccessToken()).not.toBe('eyJ.old');
    const refresh = calls.find((c) => c.body.get('grant_type') === 'refresh_token')!;
    expect(refresh.body.get('refresh_token')).toBe('rt-1');
    expect(refresh.body.get('resource')).toBeNull();
    expect(JSON.parse(readFileSync(authPath(), 'utf8'))).toMatchObject({ refreshToken: 'rt-2', baseUrl: API });
  });

  it('logout revokes at Atlas and forgets the file, and never throws offline', async () => {
    writeFileSync(authPath(), JSON.stringify({ accessToken: 'eyJ.old', refreshToken: 'rt-1', expiresAt: Date.now() + 3_600_000, baseUrl: API }));
    await (await cliLogin(ctx())).logout();
    expect(calls.some((c) => c.method === 'POST' && c.body.get('token') === 'rt-1')).toBe(true);
    expect(readAuth()).toBeNull();

    writeFileSync(authPath(), JSON.stringify({ accessToken: 'eyJ.old', refreshToken: 'rt-1', baseUrl: API }));
    const offline = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    await (await cliLogin({ ...ctx(), fetch: offline })).logout();
    expect(readAuth()).toBeNull();
  });
});
