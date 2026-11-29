#!/usr/bin/env node
/**
 * `crossly` — the published bin. The whole CLI is `run` in main.ts, which
 * returns the exit code; this is the one place that exits with it.
 */
import { run } from './main.js';

export { GLOBAL_FLAGS } from './main.js';

void run(process.argv.slice(2)).then((code) => process.exit(code));
