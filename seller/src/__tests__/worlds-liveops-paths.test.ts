import { describe, expect, it } from 'vitest';
import { worldsLiveOpsPath } from '../worlds-liveops-paths.js';
import { COMMAND_INDEX } from '../generated/commands.js';

const EXP = '0f8fad5b-d9cb-469f-a165-70867728950e';

describe('crossly worlds analytics|config|experiments|events|alerts|audit', () => {
  it('maps the documented spellings onto the generated worlds-analytics commands', () => {
    const raw: Record<string, string | boolean> = { report: 'retention' };
    expect(worldsLiveOpsPath(['worlds', 'analytics', EXP], raw)).toEqual(['worlds-analytics', 'report']);
    expect(raw['experience-id']).toBe(EXP);
    expect(worldsLiveOpsPath(['worlds', 'analytics', 'query', EXP], {})).toEqual(['worlds-analytics', 'query']);
    expect(worldsLiveOpsPath(['worlds', 'experiments', 'start', EXP], {})).toEqual(['worlds-analytics', 'experiments-start']);
    expect(worldsLiveOpsPath(['worlds', 'config', EXP], {})).toEqual(['worlds-analytics', 'config-get']);
    expect(worldsLiveOpsPath(['worlds', 'audit', EXP], {})).toEqual(['worlds-analytics', 'audit']);
    expect(worldsLiveOpsPath(['worlds', 'launcher'], {})).toEqual(['worlds', 'launcher']);
    expect(worldsLiveOpsPath(['orders', 'config'], {})).toEqual(['orders', 'config']);
  });

  it('turns key=value words into --set for `config set`', () => {
    const raw: Record<string, string | boolean> = {};
    expect(worldsLiveOpsPath(['worlds', 'config', 'set', EXP, 'walkSpeed=20', 'mode=hard', 'flags={"a":true}'], raw)).toEqual(['worlds-analytics', 'config-set']);
    expect(JSON.parse(String(raw.set))).toEqual({ walkSpeed: 20, mode: 'hard', flags: { a: true } });
  });

  it('every verb it can produce exists in the generated tree', () => {
    const verbs = [
      'report', 'query', 'audit', 'config-get', 'config-put', 'config-set', 'config-versions', 'config-rollback',
      'experiments-list', 'experiments-create', 'experiments-results', 'experiments-update', 'experiments-start', 'experiments-stop', 'experiments-ship',
      'events-list', 'events-create', 'events-update', 'events-cancel', 'alerts-list', 'alerts-settings', 'alerts-configure', 'alerts-ack',
    ];
    for (const v of verbs) expect(COMMAND_INDEX.get(`worlds-analytics ${v}`), v).toBeDefined();
  });
});
