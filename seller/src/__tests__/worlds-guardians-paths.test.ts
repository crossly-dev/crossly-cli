import { describe, expect, it } from 'vitest';
import { worldsGuardiansPath } from '../worlds-guardians-paths.js';
import { COMMAND_INDEX } from '../generated/commands.js';

const CHILD = '0f8fad5b-d9cb-469f-a165-70867728950e';

describe('crossly worlds mature|parental|rating|transparency', () => {
  it('Mature: status, on/off, verify', () => {
    expect(worldsGuardiansPath(['worlds', 'mature'], {})).toEqual(['worlds-guardians', 'mature-status']);
    const on: Record<string, string | boolean> = {};
    expect(worldsGuardiansPath(['worlds', 'mature', 'on'], on)).toEqual(['worlds-guardians', 'mature-set']);
    expect(on['show-mature']).toBe('true');
    const off: Record<string, string | boolean> = {};
    worldsGuardiansPath(['worlds', 'mature', 'off'], off);
    expect(off['show-mature']).toBe('false');
    expect(worldsGuardiansPath(['worlds', 'mature', 'verify'], {})).toEqual(['worlds-guardians', 'mature-verify']);
  });

  it('parental: child id and invite code become flags', () => {
    expect(worldsGuardiansPath(['worlds', 'parental'], {})).toEqual(['worlds-guardians', 'parental-me']);
    expect(worldsGuardiansPath(['worlds', 'parental', 'invite'], {})).toEqual(['worlds-guardians', 'parental-invite']);
    const acc: Record<string, string | boolean> = { pin: '4826' };
    expect(worldsGuardiansPath(['worlds', 'parental', 'accept', 'ABCD-EFGH-JKLM'], acc)).toEqual(['worlds-guardians', 'parental-accept']);
    expect(acc.code).toBe('ABCD-EFGH-JKLM');
    const set: Record<string, string | boolean> = { pin: '4826', 'max-rating': 'teen' };
    expect(worldsGuardiansPath(['worlds', 'parental', 'set', CHILD], set)).toEqual(['worlds-guardians', 'parental-set']);
    expect(set['child-id']).toBe(CHILD);
    expect(worldsGuardiansPath(['worlds', 'parental', 'children'], {})).toEqual(['worlds-guardians', 'parental-children']);
  });

  it('rating and transparency', () => {
    expect(worldsGuardiansPath(['worlds', 'rating'], {})).toEqual(['worlds-guardians', 'rating-questionnaire']);
    const c: Record<string, string | boolean> = {};
    expect(worldsGuardiansPath(['worlds', 'rating', 'compute', 'answers.json'], c)).toEqual(['worlds-guardians', 'rating-compute']);
    expect(c.answers).toBe('@answers.json');
    expect(worldsGuardiansPath(['worlds', 'transparency'], {})).toEqual(['worlds-guardians', 'transparency-list']);
    const m: Record<string, string | boolean> = {};
    expect(worldsGuardiansPath(['worlds', 'transparency', '2026-09'], m)).toEqual(['worlds-guardians', 'transparency-get']);
    expect(m.month).toBe('2026-09');
  });

  it('leaves other worlds commands alone', () => {
    expect(worldsGuardiansPath(['worlds', 'launcher'], {})).toEqual(['worlds', 'launcher']);
    expect(worldsGuardiansPath(['orders', 'rating'], {})).toEqual(['orders', 'rating']);
  });

  it('every verb it can produce exists in the generated tree', () => {
    const verbs = [
      'mature-status', 'mature-set', 'mature-verify', 'parental-me', 'parental-invite', 'parental-withdraw', 'parental-accept', 'parental-children',
      'parental-child', 'parental-set', 'parental-pin', 'parental-unlink', 'rating-questionnaire', 'rating-compute', 'transparency-list', 'transparency-get',
    ];
    for (const v of verbs) expect(COMMAND_INDEX.get(`worlds-guardians ${v}`), v).toBeDefined();
  });
});
