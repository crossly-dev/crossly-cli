import { existsSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * The CLI's tests read the buyer MCP registry (and the SDK under it) from
 * SOURCE, not from the sibling packages' built `dist/`.
 *
 * Why: `@crossly/buyer-mcp`'s exports map points at `dist/`, which is
 * gitignored and only as fresh as the last `pnpm build`. Round 6 added eight
 * vault tools to the registry and the CLI's command map in the same change;
 * against a `dist/` built before it, `commands.ts` throws ("maps
 * get_my_vault_worth, which is not in the registry") and every test fails
 * until someone remembers a manual rebuild. `pnpm test` builds nothing, so
 * the tests now follow the source the way the rest of the workspace does.
 *
 * All three entry points are aliased together on purpose: `index.ts` calls
 * `configureClient` from `@crossly/buyer-mcp/api`, and the tools import that
 * same module relatively. Half source, half dist would be two module
 * instances, and the client the CLI configures would never reach the tools
 * (registry-source.test.ts pins this).
 *
 * Exact-match patterns, so `@crossly/buyer-mcp` never swallows its subpaths.
 * Each alias reads the source through the DECLARED dependency in node_modules
 * (the workspace links the sibling package, which has src/), never a sibling
 * folder; installed from npm a package has no src/, so a standalone clone (the
 * public mirror) gets no alias and resolves the published packages. The shipped binary is unchanged: `tsc` still compiles against the
 * packages' types, and `pnpm -r build` builds them first (topological order).
 */
const here = dirname(fileURLToPath(import.meta.url));

/** A declared dependency's source file when the install links the workspace package (it has src/), else null. */
function source(pkg: string, file: string): string | null {
  const dir = join(here, 'node_modules', ...pkg.split('/'));
  if (!existsSync(dir)) return null;
  const abs = join(realpathSync(dir), file);
  return existsSync(abs) ? abs : null;
}

const SOURCES: Array<[RegExp, string | null]> = [
  [/^@crossly\/buyer-mcp\/registry$/, source('@crossly/buyer-mcp', 'src/registry.ts')],
  [/^@crossly\/buyer-mcp\/api$/, source('@crossly/buyer-mcp', 'src/api.ts')],
  [/^@crossly\/buyer-sdk$/, source('@crossly/buyer-sdk', 'src/index.ts')],
];

const alias = SOURCES.flatMap(([find, replacement]) => (replacement ? [{ find, replacement }] : []));

export default defineConfig({
  resolve: { alias },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
