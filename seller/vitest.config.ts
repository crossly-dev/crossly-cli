import { existsSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * The CLI's tests read the MCP registry (and the SDK under it) from SOURCE,
 * not from the sibling packages' built `dist/` — the same arrangement as
 * packages/buyer-cli/vitest.config.ts.
 *
 * Why: `@crossly/mcp`'s exports map points at `dist/`, which is gitignored and
 * only as fresh as the last build. command-coverage.test asserts the generated
 * command tree against the registry; against a stale dist it reported 103
 * orphaned commands on a healthy main. The old fix was a `pretest` that ran a
 * full tsc of mcp (2,250 tools) and of this package (2,000+ commands) before
 * every test run, inside turbo too, which had already built both. Reading the
 * source makes the test mean what it says with no build at all.
 *
 * All three are aliased together on purpose: `run-tool.ts` calls
 * `configureClient` from `@crossly/mcp/api`, and the tools import that same
 * module relatively. Half source, half dist would be two module instances,
 * and the client the CLI configures would never reach the tools.
 *
 * Exact-match patterns, so `@crossly/mcp` never swallows its subpaths. Each
 * alias reads the source through the DECLARED dependency in node_modules (the
 * workspace links the sibling package, which has src/), never a sibling
 * folder; installed from npm a package has no src/, so a standalone clone (the
 * public mirror) gets no alias and resolves the published packages. The
 * shipped binary is unchanged: `tsc` still compiles against the packages'
 * types, and the bin is still dist/index.js.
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
  [/^@crossly\/mcp\/registry$/, source('@crossly/mcp', 'src/registry.ts')],
  [/^@crossly\/mcp\/api$/, source('@crossly/mcp', 'src/api.ts')],
  [/^@crossly\/sdk$/, source('@crossly/sdk', 'src/index.ts')],
];

const alias = SOURCES.flatMap(([find, replacement]) => (replacement ? [{ find, replacement }] : []));

export default defineConfig({
  resolve: { alias },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
