import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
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
 * alias applies only when the sibling source exists: a standalone copy of this
 * package (the public mirror) resolves the published packages as usual. The
 * shipped binary is unchanged: `tsc` still compiles against the packages'
 * types, and the bin is still dist/index.js.
 */
const here = dirname(fileURLToPath(import.meta.url));

const SOURCES: Array<[RegExp, string]> = [
  [/^@crossly\/mcp\/registry$/, '../mcp/src/registry.ts'],
  [/^@crossly\/mcp\/api$/, '../mcp/src/api.ts'],
  [/^@crossly\/sdk$/, '../sdk/src/index.ts'],
];

const alias = SOURCES.map(([find, rel]) => ({ find, replacement: resolve(here, rel) })).filter((a) =>
  existsSync(a.replacement),
);

export default defineConfig({
  resolve: { alias },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
