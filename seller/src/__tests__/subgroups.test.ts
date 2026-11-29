import { describe, expect, it } from 'vitest';
import { joinSubgroups } from '../subgroups.js';
import { COMMAND_INDEX } from '../generated/commands.js';

describe('three-word commands', () => {
  it('joins `worlds classic <verb>` onto the generated verb', () => {
    expect(joinSubgroups(['worlds', 'classic', 'versions', 'x'])).toEqual(['worlds', 'classic-versions', 'x']);
    expect(joinSubgroups(['worlds', 'launcher'])).toEqual(['worlds', 'launcher']);
    expect(joinSubgroups(['orders', 'classic', 'x'])).toEqual(['orders', 'classic', 'x']);
  });

  it('reaches every Classic lifecycle command and the launcher', () => {
    for (const verb of ['versions', 'submit', 'publish', 'unpublish', 'stats']) {
      const [g, v] = joinSubgroups(['worlds', 'classic', verb]);
      expect(COMMAND_INDEX.get(`${g} ${v}`)?.tool).toBe(`worlds_classic_${verb}`);
    }
    expect(COMMAND_INDEX.get('worlds launcher')?.tool).toBe('worlds_launcher');
  });

  it('promotes `worlds badges <verb>` to the worlds-badges group', () => {
    expect(joinSubgroups(['worlds', 'badges', 'list', 'x'])).toEqual(['worlds-badges', 'list', 'x']);
    for (const [verb, tool] of [['list', 'list_worlds_badges'], ['create', 'create_worlds_badge'], ['update', 'update_worlds_badge'], ['game', 'get_worlds_game_badges'], ['player', 'get_worlds_player_badges'], ['mine', 'get_worlds_badges_mine'], ['set-profile', 'set_worlds_badges_profile']]) {
      const [g, v] = joinSubgroups(['worlds', 'badges', verb!]);
      expect(COMMAND_INDEX.get(`${g} ${v}`)?.tool).toBe(tool);
    }
  });
});
