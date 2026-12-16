/**
 * A `crossly_pat_test_` token in CROSSLY_PAT talks to production like a live one (the sandbox runs there, on
 * sandbox sellers); CROSSLY_API_BASE_URL still wins; a team/apps scope refusal says to use a PAT.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiBase, DEFAULT_API_BASE } from '../client.js';
import { toCliError } from '../commands/run-tool.js';
import { EXIT } from '../exit.js';
import { CLI_SCOPES, PAT_ONLY_SCOPES } from '../scopes.js';

afterEach(() => vi.unstubAllEnvs());

describe('apiBase', () => {
  it('sends test and live PATs alike to production', () => {
    vi.stubEnv('CROSSLY_API_BASE_URL', '');
    expect(apiBase('crossly_pat_test_abc')).toBe(DEFAULT_API_BASE);
    expect(apiBase('crossly_pat_live_abc')).toBe(DEFAULT_API_BASE);
  });

  it('reads CROSSLY_PAT by default', () => {
    vi.stubEnv('CROSSLY_API_BASE_URL', '');
    vi.stubEnv('CROSSLY_PAT', 'crossly_pat_test_xyz');
    expect(apiBase()).toBe(DEFAULT_API_BASE);
  });

  it('an explicit base URL wins', () => {
    vi.stubEnv('CROSSLY_API_BASE_URL', 'http://localhost:3001/api');
    expect(apiBase('crossly_pat_test_abc')).toBe('http://localhost:3001/api');
  });
});

describe('scopes', () => {
  it('login asks for the storefront scopes and none OAuth refuses', () => {
    expect(CLI_SCOPES).toEqual(expect.arrayContaining(['storefronts:read', 'storefronts:write']));
    for (const s of PAT_ONLY_SCOPES) expect(CLI_SCOPES).not.toContain(s);
  });

  it('a team/apps refusal on a login session points at CROSSLY_PAT', () => {
    vi.stubEnv('CROSSLY_PAT', '');
    const e = toCliError({
      status: 403,
      payload: { code: 'insufficient_scope', message: 'nope', required: 'team:read' },
    });
    expect(e.code).toBe(EXIT.forbiddenScope);
    expect(e.message).toMatch(/CROSSLY_PAT/);
  });
});
