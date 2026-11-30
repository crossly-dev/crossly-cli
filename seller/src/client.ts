/**
 * Turning a stored session into a working API client.
 *
 * Also the one place that decides a token is no longer usable, which is why
 * refresh lives here rather than in each command: a command that got a 401
 * halfway through a paginated walk would otherwise have to know how to recover
 * on its own, and 287 commands cannot each be trusted to.
 */
import { createClient, defaultBaseUrlFor, type CrosslyClient } from '@crossly/sdk';
import { CliError, EXIT } from './exit.js';
import { envToken, readAuth } from './auth/store.js';
import { cliLogin, isLoginRequired } from './auth/login.js';

export const DEFAULT_API_BASE = 'https://crossly.net/api';

/**
 * The API this run talks to: `CROSSLY_API_BASE_URL` when set; else, for a `CROSSLY_PAT`, the environment the token
 * belongs to (the SDK's defaultBaseUrlFor: `crossly_pat_test_…` → the sandbox, otherwise production — a test token
 * sent to production is refused `credential_environment_mismatch`); else the API the stored login was made for;
 * else production.
 */
export function apiBase(token: string | null = envToken()): string {
  const explicit = process.env.CROSSLY_API_BASE_URL;
  if (explicit) return explicit;
  if (token) return defaultBaseUrlFor(token);
  return readAuth()?.baseUrl ?? DEFAULT_API_BASE;
}

/** The web origin, derived from the API base so a staging login stays on staging. */
export function webBase(): string {
  const explicit = process.env.CROSSLY_WEB_BASE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  return apiBase(null).replace(/\/api$/, '');
}

export interface ResolvedAuth {
  token: string;
  /** Where it came from, so `whoami` can tell the user what it is trusting. */
  source: 'env' | 'file';
}

/**
 * Find a usable token, refreshing an expired one if we can.
 *
 * `CROSSLY_PAT` wins. A CI job that sets it must not silently pick up a
 * developer token baked into the image, and an env var is the only credential
 * the user can see at the point of use.
 */
export async function resolveAuth(): Promise<ResolvedAuth> {
  const fromEnv = envToken();
  if (fromEnv) return { token: fromEnv, source: 'env' };

  const stored = readAuth();
  if (!stored) {
    throw new CliError(
      'Not signed in. Run `crossly login` (or set CROSSLY_PAT).',
      EXIT.unauthenticated,
      'unauthenticated',
    );
  }

  // Atlas's CLI login refreshes a token that expires within a minute (overlapping calls share one refresh)
  // and forgets a session whose refresh was refused.
  try {
    const auth = await cliLogin({ webBase: webBase(), apiBase: apiBase(null) });
    return { token: await auth.getAccessToken(), source: 'file' };
  } catch (err) {
    if (!(await isLoginRequired(err))) throw err;
    // A refresh token can be revoked from the web app; that is a deliberate
    // act by the user and deserves the plain answer rather than a retry loop.
    throw new CliError(
      'Your session was revoked or expired. Run `crossly login` again.',
      EXIT.unauthenticated,
      'session_expired',
    );
  }
}

export async function client(): Promise<CrosslyClient> {
  const { token, source } = await resolveAuth();
  return createClient({
    pat: token,
    baseUrl: source === 'env' ? apiBase(token) : apiBase(null),
    userAgent: '@crossly/cli',
  });
}
