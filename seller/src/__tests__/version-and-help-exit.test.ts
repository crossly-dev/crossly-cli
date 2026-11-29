/**
 * `crossly --version` prints the package version, and `crossly --help` exits 0 (it asked for help) while a bare
 * `crossly` stays a usage error. Before: no --version at all from npm, and --help exited 2, so a shell check like
 * `crossly --help >/dev/null && …` failed on a working install.
 */
import { readFileSync } from 'node:fs';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { EXIT } from '../exit.js';
import { run } from '../main.js';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };

afterEach(() => vi.restoreAllMocks());

function capture(): () => string {
  let out = '';
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    out += String(chunk);
    return true;
  });
  return () => out;
}

describe('crossly --version / --help', () => {
  it('--version prints the package version and exits 0', async () => {
    const out = capture();
    expect(await run(['--version'])).toBe(EXIT.ok);
    expect(out().trim()).toBe(pkg.version);
  });

  it('--help exits 0, a bare `crossly` exits with the usage code', async () => {
    capture();
    expect(await run(['--help'])).toBe(EXIT.ok);
    expect(await run([])).toBe(EXIT.usage);
  });
});
