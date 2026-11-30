/**
 * `crossly worlds init` scaffolds a runnable project from the templates that
 * ship inside @crossly/worlds — and refuses to clobber a folder with work in it.
 */
// select-tests: walks packages/worlds/templates
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { listTemplates, worldsInit } from '../commands/worlds.js';
import { CliError } from '../exit.js';

const dirs: string[] = [];
async function tmp(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), 'crossly-worlds-'));
  dirs.push(d);
  return d;
}

afterAll(async () => {
  for (const d of dirs) await rm(d, { recursive: true, force: true });
});

// @crossly/worlds is a devDependency: the monorepo always links it, a standalone clone of the public crossly-cli
// repo cannot install it (it is not on npm), and `crossly worlds init` then says so instead of scaffolding.
const hasWorlds = ((): boolean => {
  try {
    createRequire(import.meta.url).resolve('@crossly/worlds/package.json');
    return true;
  } catch {
    return false;
  }
})();

describe.runIf(!hasWorlds)('crossly worlds init without @crossly/worlds', () => {
  it('names the missing package', async () => {
    await expect(listTemplates()).rejects.toThrow(/@crossly\/worlds is not installed/);
  });
});

describe.runIf(hasWorlds)('crossly worlds init', () => {
  it('lists the shipped templates', async () => {
    expect(await listTemplates()).toContain('obby');
  });

  it('scaffolds the obby with the project name in world.json', async () => {
    const d = join(await tmp(), 'my-obby');
    expect(await worldsInit({ dir: d, template: 'obby', name: 'Sky Run', force: false })).toBe(0);
    const world = JSON.parse(await readFile(join(d, 'world.json'), 'utf8'));
    expect(world).toMatchObject({ name: 'Sky Run', maxPlayers: 50, tickRate: 30 });
    expect(await readdir(join(d, 'src', 'server'))).toEqual(['Obby.server.ts']);
    const place = JSON.parse(await readFile(join(d, 'place.json'), 'utf8'));
    expect(place.format).toBe('crossly-place/1');
  });

  it('refuses a non-empty folder without --force and an unknown template', async () => {
    const d = await tmp();
    await writeFile(join(d, 'keep.txt'), 'mine');
    await expect(worldsInit({ dir: d, template: 'obby', force: false })).rejects.toThrow(/not empty/);
    await expect(worldsInit({ dir: d, template: 'nope', force: true })).rejects.toBeInstanceOf(CliError);
    expect(await worldsInit({ dir: d, template: 'obby', force: true })).toBe(0);
    expect(await readFile(join(d, 'keep.txt'), 'utf8')).toBe('mine');
  });
});
