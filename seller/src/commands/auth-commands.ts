/**
 * `crossly login` / `logout` / `whoami`.
 *
 * ── CHOOSING A FLOW ──────────────────────────────────────────────────
 * Loopback PKCE when a browser is plausible, device code otherwise. The
 * fallback is automatic rather than a flag the user has to know about: the
 * machines that cannot do loopback — SSH, containers, agent sandboxes — are
 * exactly the ones where the person has no idea why a browser never opened.
 *
 * `--device` forces the second flow for the case the detection misses.
 *
 * Both flows are Atlas's `createCliLogin` (auth/login.ts) against Crossly's
 * authorization server, the web origin's `/atlas` mount. Logout revokes the
 * tokens there, so a signed-out machine holds nothing that still works.
 */
import { CliError, EXIT } from '../exit.js';
import { apiBase, webBase, resolveAuth } from '../client.js';
import { envToken, readAuth, authPath } from '../auth/store.js';
import { cliLogin, type CliLoginMode } from '../auth/login.js';
import { note, printResult, type Format } from '../render/output.js';

/**
 * Is a browser plausible here?
 *
 * SSH_CONNECTION is the strong signal — a remote shell has no browser to open
 * and the loopback listener would be on the wrong machine entirely, so the
 * callback could never arrive. `DISPLAY` covers bare Linux. CI is included
 * because an automated run must never sit waiting on a consent screen.
 * (Atlas's `auto` mode checks CI, SSH and a terminal as well; this adds the
 * display check and keeps the decision visible here.)
 */
function browserLikely(): boolean {
  if (process.env.CI) return false;
  if (process.env.SSH_CONNECTION || process.env.SSH_TTY) return false;
  if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    return false;
  }
  return true;
}

/** `--device`, or no browser here: the device flow. Otherwise Atlas's `auto` (loopback when it can open one). */
export function loginMode(raw: Record<string, string | boolean>): CliLoginMode {
  return raw.device === true || !browserLikely() ? 'device' : 'auto';
}

export async function login(raw: Record<string, string | boolean>, format: Format): Promise<void> {
  if (envToken()) {
    // Logging in would write a token that the env var then shadows on every
    // command — a session that exists and is never used.
    note('CROSSLY_PAT is set; it takes precedence over a stored session.');
    note('Unset it first if you want `crossly login` to take effect.');
  }

  const auth = await cliLogin({ webBase: webBase(), apiBase: apiBase(null), mode: loginMode(raw) });
  try {
    await auth.login();
  } catch (err) {
    throw new CliError((err as Error).message || 'Sign-in failed.', EXIT.unauthenticated);
  }

  note(`Signed in. Token stored at ${authPath()}.`);
  printResult({ ok: true, storedAt: authPath() }, format);
}

/** Did this request reach the issuer's revocation endpoint and get a 2xx? */
function isRevocation(input: Parameters<typeof fetch>[0]): boolean {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return /\/revoke(\?|$)/.test(url);
}

export async function logout(format: Format): Promise<void> {
  const had = readAuth() !== null;
  // End the grant at Atlas before forgetting it: a copied auth.json must not keep working.
  // Best effort (Atlas's logout never throws on a network failure), so an offline logout still
  // clears the file; `revoked` says whether Atlas's revocation endpoint answered 2xx.
  let revoked = false;
  const watched: typeof fetch = async (input, init) => {
    const res = await fetch(input, init);
    if (res.ok && isRevocation(input)) revoked = true;
    return res;
  };
  const auth = await cliLogin({ webBase: webBase(), apiBase: apiBase(null), fetch: watched });
  await auth.logout();
  if (envToken()) {
    // Clearing the file cannot unset an env var, and saying "signed out" while
    // the next command still works would be a lie.
    note('Removed the stored session, but CROSSLY_PAT is still set in this shell.');
  }
  printResult({ ok: true, hadSession: had, revoked: had && revoked }, format);
}

export async function whoami(format: Format): Promise<void> {
  const { token, source } = await resolveAuth();

  // Asked of the API rather than read from the file: the point of `whoami` is
  // "who does the server think I am", and a cached answer would still look
  // right after the token was revoked.
  const { client } = await import('../client.js');
  const c = await client();
  let account: unknown;
  try {
    account = await c.raw.request({ method: 'GET', path: '/v1/me' });
  } catch (err) {
    throw new CliError(
      `That token is not accepted: ${(err as Error).message}`,
      EXIT.unauthenticated,
    );
  }

  printResult(
    {
      account,
      tokenSource: source === 'env' ? 'CROSSLY_PAT' : authPath(),
      tokenPrefix: `${token.slice(0, 16)}…`,
      apiBase: apiBase(null),
    },
    format,
  );
}
