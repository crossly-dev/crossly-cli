#!/usr/bin/env node
/**
 * The notes of one GitHub release: what changed in that version of the package, then where it is on npm.
 *
 * Copied into each npm-package mirror by the Crossly monorepo's scripts/sync-public-mirrors.mjs and run by
 * .github/workflows/publish.yml after a package is published and tagged.
 *
 *   node .github/release-notes.mjs "@crossly/sdk@0.3.13"            notes for the commit checked out
 *   node .github/release-notes.mjs "@crossly/sdk@0.3.12" --at <ref>  notes for an earlier release, read at that ref
 *
 * What changed comes from the package's CHANGELOG.md: the section headed `## <version>`, which the sync writes
 * for every version it ships. A version with no section gets the commits and the files changed in the package's
 * folder since its previous release tag instead, so a release never says nothing. Needs the full history and the
 * tags (actions/checkout with `fetch-depth: 0`).
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const git = (args) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return '';
  }
};

/** `@scope/name@1.2.3` -> { name, version }. */
export function parseSpec(spec) {
  const at = spec.lastIndexOf('@');
  if (at <= 0) throw new Error(`"${spec}" is not <package>@<version>`);
  return { name: spec.slice(0, at), version: spec.slice(at + 1) };
}

/** The body of the `## <version>` section of a CHANGELOG.md, or '' when there is none. */
export function changelogSection(changelog, version) {
  const lines = String(changelog ?? '').replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => l.startsWith('## ') && l.slice(3).trim().split(/\s+/)[0].replace(/^v/, '') === version);
  if (start < 0) return '';
  let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n').trim();
}

const semverParts = (v) => v.split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
export function compareVersions(a, b) {
  const [pa, pb] = [semverParts(a), semverParts(b)];
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/** The release tag of the same package just below `version`, from a list of tag names. */
export function previousTag(tags, name, version) {
  return (
    tags
      .filter((t) => t.startsWith(`${name}@`))
      .map((t) => ({ tag: t, version: t.slice(name.length + 1) }))
      .filter((t) => /^\d+\.\d+\.\d+/.test(t.version) && compareVersions(t.version, version) < 0)
      .sort((a, b) => compareVersions(a.version, b.version))
      .at(-1)?.tag ?? null
  );
}

/** Tags hold `@` and `/`: only the `@` needs escaping in a compare link. */
const tagInUrl = (tag) => tag.replace(/@/g, '%40');

/**
 * @param {{ name: string, version: string, section: string, previous: string | null, commits: string[],
 *   files: string[], stat: string, repository?: string }} input
 */
export function renderNotes({ name, version, section, previous, commits, files, stat, repository }) {
  const out = [];
  if (section) {
    out.push("## What's changed", '', section, '');
  } else if (previous) {
    out.push(`## What's changed since ${previous}`, '');
    if (commits.length) out.push(...commits.map((c) => `- ${c}`), '');
    if (files.length) {
      const shown = files.slice(0, 40);
      out.push(stat ? `Files changed (${stat}):` : 'Files changed:', '', ...shown.map((f) => `- \`${f}\``));
      if (files.length > shown.length) out.push(`- and ${files.length - shown.length} more`);
      out.push('');
    }
    if (!commits.length && !files.length) out.push('No file of this package changed; it was published again with updated dependencies.', '');
  } else {
    out.push(`First release of ${name} from this repository.`, '');
  }
  if (previous && repository) {
    out.push(`Full diff: https://github.com/${repository}/compare/${tagInUrl(previous)}...${tagInUrl(`${name}@${version}`)}`, '');
  }
  out.push(`Published to npm: https://www.npmjs.com/package/${name}/v/${version}`, '');
  return out.join('\n');
}

/** The folder ('.' or a top-level folder) whose package.json at `ref` has this name. */
function packageDir(ref, name) {
  const top = git(['ls-tree', '-d', '--name-only', ref]).split('\n').filter((d) => d && !d.startsWith('.'));
  for (const dir of ['.', ...top]) {
    const raw = git(['show', `${ref}:${dir === '.' ? '' : `${dir}/`}package.json`]);
    if (!raw) continue;
    try {
      if (JSON.parse(raw).name === name) return dir;
    } catch {
      // not a manifest
    }
  }
  return null;
}

export function notesFor(spec, { ref = 'HEAD', repository = process.env.GITHUB_REPOSITORY } = {}) {
  const { name, version } = parseSpec(spec);
  const dir = packageDir(ref, name);
  if (!dir) throw new Error(`no package.json named ${name} at ${ref}`);
  const prefix = dir === '.' ? '' : `${dir}/`;
  const section = changelogSection(git(['show', `${ref}:${prefix}CHANGELOG.md`]), version);
  const previous = previousTag(git(['tag', '--list', `${name}@*`]).split('\n').filter(Boolean), name, version);
  let commits = [];
  let files = [];
  let stat = '';
  if (!section && previous) {
    const range = `${previous}..${ref}`;
    commits = git(['log', '--format=%s', range, '--', dir]).split('\n').filter(Boolean);
    files = git(['diff', '--name-only', previous, ref, '--', dir]).split('\n').filter(Boolean);
    stat = git(['diff', '--shortstat', previous, ref, '--', dir]).trim();
  }
  return renderNotes({ name, version, section, previous, commits, files, stat, repository });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--at');
  const ref = at >= 0 ? args.splice(at, 2)[1] : 'HEAD';
  if (!args[0]) {
    console.error('usage: node .github/release-notes.mjs <package>@<version> [--at <ref>]');
    process.exit(2);
  }
  process.stdout.write(notesFor(args[0], { ref }));
}
