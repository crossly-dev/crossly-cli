#!/usr/bin/env node
/**
 * Publish every package in this mirror whose version is not on npm yet.
 *
 * Copied into each npm-package mirror by the Crossly monorepo's
 * scripts/sync-public-mirrors.mjs, which also sets each package's version: it
 * stays the same while the source is unchanged and moves up when it changes.
 * So "not on npm yet" means exactly "changed since the last publish".
 *
 *   node .github/publish.mjs            build, pack and (with PUBLISH=1) publish with provenance
 *   node .github/publish.mjs --check    only print what would be published
 *
 * A package that depends on another @crossly package waits (up to 20 min) until
 * that exact version is on npm: the SDK, MCP and CLI mirrors are pushed together
 * and publish in parallel, and the CLI must not ship pinned to an SDK that is
 * still being published.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, appendFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const CHECK = process.argv.includes('--check');
const PUBLISH = process.env.PUBLISH === '1';
// npm is npm.cmd on Windows (needs a shell); node is a real executable (a shell would mangle -e code).
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && cmd === 'npm' });
const capture = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const onNpm = (name, version) => capture('npm', ['view', `${name}@${version}`, 'version']) === version;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dirs = ['.', ...readdirSync('.', { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name)]
  .filter((d) => existsSync(join(d, 'package.json')));

const published = [];
for (const dir of dirs) {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const { name, version } = manifest;
  if (manifest.private) {
    console.log(`${name}: private, skipped`);
    continue;
  }
  if (onNpm(name, version)) {
    console.log(`${name}@${version}: already on npm`);
    continue;
  }
  console.log(`${name}@${version}: not on npm yet`);
  if (CHECK) continue;

  for (const [dep, range] of Object.entries(manifest.dependencies ?? {})) {
    if (!dep.startsWith('@crossly/')) continue;
    const want = String(range).replace(/^[\^~]/, '');
    for (let i = 0; !onNpm(dep, want); i++) {
      if (i >= 40) throw new Error(`${name} needs ${dep}@${want}, which is still not on npm after 20 minutes`);
      console.log(`  waiting for ${dep}@${want} to be published…`);
      await sleep(30_000);
    }
  }

  run('npm', ['install', '--no-audit', '--no-fund'], dir);
  if (manifest.scripts?.build) run('npm', ['run', 'build'], dir);
  // The entry must at least load (a browser bundle: parse). The monorepo gate already ran the tests on this source.
  const entry = manifest.exports?.['.']?.import ?? manifest.exports?.['.']?.default ?? manifest.module ?? manifest.main;
  if (entry && !manifest.bin) {
    const file = './' + entry.replace(/^\.\//, '');
    if (manifest.crossly?.runtime === 'browser') run('node', ['--check', file], dir);
    else run('node', ['--input-type=module', '-e', `await import(${JSON.stringify(file)})`], dir);
  }

  if (PUBLISH) {
    run('npm', ['publish', '--provenance', '--access', 'public'], dir);
    published.push(`${name}@${version}`);
  } else {
    run('npm', ['pack', '--dry-run'], dir);
  }
}

if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `published=${published.join(' ')}\n`);
console.log(published.length ? `published: ${published.join(', ')}` : 'nothing published');
