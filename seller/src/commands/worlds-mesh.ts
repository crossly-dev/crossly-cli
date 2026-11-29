/**
 * `crossly worlds import-mesh` — Studio's Import Mesh from a terminal or CI
 * (docs/creator/04 §4 "Mesh import"). Reads the .glb from disk and calls
 * POST /v1/worlds/experiences/:id/assets/meshes (or …/meshes/check with
 * --check): the same safety parse, budgets, phone LOD and collision hull.
 *
 *   crossly worlds import-mesh <experienceId> statue.glb [--place <placeId>] [--parent <nodeId>]
 *                              [--name "Statue"] [--collision Hull|Box] [--at x,y,z] [--check]
 *
 * A refused model prints every failing line and the fix list, and exits 2.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { client } from '../client.js';
import { CliError, EXIT } from '../exit.js';
import { note, printResult, type Format } from '../render/output.js';

export interface ImportMeshOptions {
  experienceId: string;
  file: string;
  placeId?: string;
  parentId?: string;
  name?: string;
  collision?: string;
  at?: string;
  check: boolean;
  format: Format;
}

/** `--at 1,0,-4` → [1, 0, -4]. */
export function parseAt(raw: string | undefined): [number, number, number] | undefined {
  if (raw === undefined) return undefined;
  const parts = raw.split(',').map((s) => Number(s.trim()));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) throw new CliError('--at is x,y,z in studs, e.g. --at 0,0,12', EXIT.usage, 'usage');
  return parts as [number, number, number];
}

export function parseCollision(raw: string | undefined): 'Hull' | 'Box' | undefined {
  if (raw === undefined) return undefined;
  const v = raw.toLowerCase();
  if (v === 'hull') return 'Hull';
  if (v === 'box') return 'Box';
  throw new CliError('--collision is Hull or Box', EXIT.usage, 'usage');
}

/** The refusal details the api sends for a model that cannot be imported, as lines to print. */
export function refusalLines(details: unknown): string[] {
  const d = (details ?? {}) as { errors?: unknown; fixes?: unknown };
  const errors = Array.isArray(d.errors) ? d.errors.map(String) : [];
  const fixes = Array.isArray(d.fixes) ? d.fixes.map(String) : [];
  return [...errors.map((e) => `  ✗ ${e}`), ...(fixes.length ? ['Fix:'] : []), ...fixes.map((f) => `  → ${f}`)];
}

export async function worldsImportMesh(o: ImportMeshOptions): Promise<number> {
  if (!o.experienceId || !o.file) throw new CliError('Usage: crossly worlds import-mesh <experienceId> <file.glb>', EXIT.usage, 'usage');
  if (!/\.glb$/i.test(o.file)) throw new CliError('Only .glb (glTF Binary) files: export from Blender with Format "glTF Binary (.glb)"', EXIT.usage, 'usage');
  const bytes = await readFile(o.file).catch((e: Error) => {
    throw new CliError(`Cannot read ${o.file}: ${e.message}`, EXIT.usage, 'usage');
  });
  const glbBase64 = bytes.toString('base64');
  const crossly = await client();
  try {
    if (o.check) {
      const r = await crossly.worldsAssets.checkMesh(o.experienceId, glbBase64);
      printResult(r.data, o.format);
      if (!r.data.ok) for (const l of refusalLines(r.data)) note(l);
      return r.data.ok ? EXIT.ok : EXIT.usage;
    }
    const r = await crossly.worldsAssets.importMesh(o.experienceId, {
      glbBase64,
      fileName: path.basename(o.file),
      ...(o.name ? { name: o.name } : {}),
      ...(parseCollision(o.collision) ? { collision: parseCollision(o.collision) } : {}),
      ...(o.placeId ? { placeId: o.placeId } : {}),
      ...(o.parentId ? { parentId: o.parentId } : {}),
      ...(parseAt(o.at) ? { position: parseAt(o.at) } : {}),
    });
    printResult(o.format === 'table' ? { id: r.data.asset.id, name: r.data.asset.name, meshId: r.data.asset.meshPath, lod: r.data.asset.lodPath, triangles: r.data.asset.triangles, moderation: r.data.asset.moderation, inserted: r.data.inserted?.rootIds[0] ?? null } : r.data, o.format);
    if (!o.placeId) note('Not inserted: pass --place <placeId> to add it to a place, or paste the node into Studio.');
    return EXIT.ok;
  } catch (e) {
    const details = (e as { details?: unknown }).details;
    const lines = refusalLines(details);
    if (lines.length) {
      note(`${(e as Error).message}`);
      for (const l of lines) note(l);
      return EXIT.usage;
    }
    throw e;
  }
}
