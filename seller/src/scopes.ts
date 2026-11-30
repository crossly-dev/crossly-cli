/**
 * The scopes the CLI asks for.
 *
 * Everything it can do, because a token scoped narrower would make most of the
 * 287 commands fail with `insufficient_scope` — and the remedy for that is
 * another login, which is worse for the user than one honest consent screen
 * that lists what the tool does.
 *
 * Someone who wants a narrower credential still has the better option: mint a
 * PAT with exactly the scopes they want and export `CROSSLY_PAT`, which takes
 * precedence over anything `crossly login` stores.
 *
 * Shared with `crossly mcp install`, which mints a PAT for an AI client. The
 * two must not drift: an MCP server that can do less than the CLI is a
 * difference nobody would predict from the outside.
 */
export const CLI_SCOPES = [
  'inventory:read', 'inventory:write',
  'listings:read', 'listings:write',
  'orders:read', 'orders:write', 'orders:refund',
  'sales:read', 'sales:write',
  'accounts:read', 'accounts:write',
  // analytics:write = listing A/B experiments (start/edit/stop/conclude/delete; a price test can change the price).
  'analytics:read', 'analytics:write',
  'inbox:read', 'inbox:write',
  'messages:read', 'messages:write',
  'automation:read', 'automation:write',
  'customers:read', 'customers:write',
  'webhooks:read', 'webhooks:write',
  'integrations:read', 'integrations:write',
  'activity:read',
  'world:read', 'world:write', 'world:create',
  'worlds:read', 'worlds:write', 'worlds:publish', 'worlds:data', 'worlds:analytics', 'worlds:monetize', 'worlds:play',
  'toolbox:read', 'toolbox:write',
  'items:write',
  'creator:read',
  'catalog:read',
  // `crossly storefronts *` (and the --storefront flags' store lookups).
  'storefronts:read', 'storefronts:write',
  'tax:read', 'tax:write',
  // Books & tax writes: expenses, 1099-K amounts, the tax profile (business name, EIN, address).
  'books:write',
];

/**
 * Scopes no OAuth token carries, not even a first-party one like the CLI's: Atlas's consent path refuses them for
 * every app (api-kit lib/scopes.ts THIRD_PARTY_FORBIDDEN_SCOPES; lib/oauth-provider/scopes.ts keeps that ceiling for
 * first-party apps too). Asking for them would fail the whole `crossly login`, so they are left out of CLI_SCOPES and
 * the `team *` / `apps *` commands need a PAT that holds them (`CROSSLY_PAT`). run-tool.ts says so on the 403.
 */
export const PAT_ONLY_SCOPES: readonly string[] = ['team:read', 'team:manage', 'apps:read', 'apps:write', 'billing:write', 'payouts:write', 'funding:write', 'funding:approve'];
