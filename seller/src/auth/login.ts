/**
 * `crossly login` is Atlas's CLI sign-in (`createCliLogin`, @atlasauth/backend/cli).
 *
 * ── TWO FLOWS, ONE HELPER ────────────────────────────────────────────
 * Loopback PKCE when a browser can open here: the browser signs in, Atlas
 * redirects to `http://127.0.0.1:<random port>/callback`, the code is
 * exchanged — what `gh auth login` does. The device flow otherwise (SSH, a
 * container, an agent sandbox, CI): a link and a short code to approve on any
 * device. `--device` forces it. `crossly-cli` is a PUBLIC client at Atlas
 * (`http://127.0.0.1/callback` registered once; RFC 8252 port matching), so
 * PKCE carries the proof, per attempt.
 *
 * ── THE TOKEN IS FOR CROSSLY'S API ───────────────────────────────────
 * Atlas is Crossly's authorization server, mounted at `<web>/atlas`. The
 * `crossly-cli` client's `default_resource` is the API (deploy/atlas/atlas.prod.yaml,
 * spec v6 O-5), so a request that names no RFC 8707 `resource` gets a token
 * whose `aud` /api/v1 accepts; the CLI names one only when pointed at another
 * API (CROSSLY_API_RESOURCE). The scopes still start with `openid` and
 * `offline_access`: Atlas's pure-API switch (`require_openid: false`) is for
 * confidential clients only, and createCliLogin always sends a `scope`, so the
 * client's `default_scopes` never apply to it.
 *
 * Refresh (shared by overlapping calls) and logout (revokes the refresh and
 * access tokens at Atlas, then forgets them) are the helper's too. The session
 * stays in `~/.crossly/auth.json` (auth/store.ts).
 */
import type { CliSessionStore } from '@atlasauth/backend/cli';

import { note } from '../render/output.js';
import { CLI_SCOPES } from '../scopes.js';
import { sessionStore } from './store.js';

/**
 * The CLI's own OAuth client id. Not a secret and not pretending to be one — it identifies the app on the
 * consent screen. Overridable so a self-hosted or staging deployment can point at its own registered app.
 */
export const CLI_CLIENT_ID = process.env.CROSSLY_CLIENT_ID ?? 'crossly-cli';

/** RFC 8707 resource, only for a staging or self-hosted API; crossly.net's is the client's default_resource. */
export const API_RESOURCE = process.env.CROSSLY_API_RESOURCE?.trim() || undefined;

/** The OAuth/OIDC scopes Atlas needs beside the API scopes (see the module doc: a public client). */
export const OIDC_SCOPES = ['openid', 'offline_access'];

/** Atlas's issuer for a Crossly web origin: the `/atlas` mount. Overridable for a staging instance. */
export function atlasIssuer(webBase: string): string {
  const explicit = process.env.CROSSLY_ATLAS_ISSUER?.trim();
  return (explicit || `${webBase.replace(/\/$/, '')}/atlas`).replace(/\/$/, '');
}

/** The scopes to ask Atlas for: `openid`, `offline_access`, then the API's; each once. */
export function atlasScope(scopes: readonly string[]): string[] {
  return [...new Set([...OIDC_SCOPES, ...scopes])];
}

export type CliLoginMode = 'auto' | 'loopback' | 'device';

export interface CliLoginContext {
  /** The Crossly web origin (client.ts webBase()); the issuer is its `/atlas` mount. */
  webBase: string;
  /** The API base the session is for (client.ts apiBase()), kept beside it in auth.json. */
  apiBase: string;
  mode?: CliLoginMode;
  /** Tests: Atlas's injection points, passed through. */
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  open?: (url: string) => void;
  store?: CliSessionStore;
}

/**
 * Atlas's CLI login bound to Crossly: client `crossly-cli` (its default resource is the API), the API scopes, auth.json.
 * Loaded on demand so `--help` and every offline path never load the auth stack.
 */
export async function cliLogin(ctx: CliLoginContext) {
  const { createCliLogin } = await import('@atlasauth/backend/cli');
  const issuer = atlasIssuer(ctx.webBase);
  return createCliLogin({
    issuer,
    clientId: CLI_CLIENT_ID,
    appName: 'crossly',
    scope: atlasScope(CLI_SCOPES),
    ...(API_RESOURCE ? { resource: API_RESOURCE } : {}),
    mode: ctx.mode ?? 'auto',
    store: ctx.store ?? sessionStore({ issuer, clientId: CLI_CLIENT_ID, baseUrl: ctx.apiBase }),
    // stderr, so `crossly login --json` still emits only the result on stdout.
    print: note,
    ...(ctx.fetch ? { fetch: ctx.fetch } : {}),
    ...(ctx.sleep ? { sleep: ctx.sleep } : {}),
    ...(ctx.open ? { open: ctx.open } : {}),
  });
}

/** Is `err` Atlas's "run `crossly login`" (no session, or the refresh was refused)? */
export async function isLoginRequired(err: unknown): Promise<boolean> {
  const { CliLoginRequiredError } = await import('@atlasauth/backend/cli');
  return err instanceof CliLoginRequiredError;
}
