/**
 * Object and object-list flags: `crossly worlds-team send-collab-ops --ops '[…]'`,
 * `crossly worlds-team set-splits --shares @split.json` and
 * `crossly toolbox publish-asset --payload @asset.json` must reach the tool as
 * JSON, not as comma-split strings.
 */
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildArgs } from '../args.js';

const schema = {
  type: 'object',
  properties: {
    ops: { type: 'array', items: { type: 'object' } },
    tags: { type: 'array', items: { type: 'string' } },
    payload: { type: 'object' },
  },
};

describe('JSON-valued flags', () => {
  it('parses a JSON array of objects instead of splitting on commas', () => {
    const out = buildArgs({ ops: '[{"t":"delete","id":"n1"},{"t":"name","id":"n2","name":"A, B"}]' }, schema);
    expect(out.ops).toEqual([{ t: 'delete', id: 'n1' }, { t: 'name', id: 'n2', name: 'A, B' }]);
  });

  it('keeps comma lists for string arrays', () => {
    expect(buildArgs({ tags: 'door,red' }, schema).tags).toEqual(['door', 'red']);
  });

  it('reads @file for objects and arrays', () => {
    const dir = mkdtempSync(join(tmpdir(), 'crossly-cli-'));
    const file = join(dir, 'asset.json');
    writeFileSync(file, JSON.stringify({ nodes: [{ class: 'Part', name: 'Door' }] }));
    expect(buildArgs({ payload: `@${file}` }, schema).payload).toEqual({ nodes: [{ class: 'Part', name: 'Door' }] });
    const ops = join(dir, 'ops.json');
    writeFileSync(ops, '[{"t":"delete","id":"n1"}]');
    expect(buildArgs({ ops: `@${ops}` }, schema).ops).toEqual([{ t: 'delete', id: 'n1' }]);
  });

  it('names a bad array', () => {
    expect(() => buildArgs({ ops: '[not json' }, schema)).toThrow(/JSON array/);
  });
});
