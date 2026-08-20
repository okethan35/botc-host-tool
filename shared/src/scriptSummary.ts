import { MAX_PLAYERS, MIN_PLAYERS } from './constants';
import type { Role, ScriptSummary, Team } from './types/role';

/**
 * Standard 5-15 player role-count table. Lives in shared (not just on the
 * server) so the script builder can tell a host which player counts their
 * selection actually supports while they're still editing it.
 */
export const PLAYER_COUNT_TABLE: Record<number, Record<Team, number>> = {
  5: { townsfolk: 3, outsider: 0, minion: 1, demon: 1 },
  6: { townsfolk: 3, outsider: 1, minion: 1, demon: 1 },
  7: { townsfolk: 5, outsider: 0, minion: 1, demon: 1 },
  8: { townsfolk: 5, outsider: 1, minion: 1, demon: 1 },
  9: { townsfolk: 5, outsider: 2, minion: 1, demon: 1 },
  10: { townsfolk: 7, outsider: 0, minion: 2, demon: 1 },
  11: { townsfolk: 7, outsider: 1, minion: 2, demon: 1 },
  12: { townsfolk: 7, outsider: 2, minion: 2, demon: 1 },
  13: { townsfolk: 9, outsider: 0, minion: 3, demon: 1 },
  14: { townsfolk: 9, outsider: 1, minion: 3, demon: 1 },
  15: { townsfolk: 9, outsider: 2, minion: 3, demon: 1 },
};

/** True when `counts` has enough roles of every team to fill `playerCount` seats. */
export function canSupportPlayerCount(counts: Record<Team, number>, playerCount: number): boolean {
  const needed = PLAYER_COUNT_TABLE[playerCount];
  if (!needed) return false;
  return (['townsfolk', 'outsider', 'minion', 'demon'] as Team[]).every((t) => counts[t] >= needed[t]);
}

/**
 * Per-team counts for a role selection, the contiguous player range it can
 * fill, and human-readable warnings. Note the supported range can have gaps
 * (e.g. 7 players needs 0 outsiders but 6 needs 1), so minPlayers/maxPlayers
 * are the outer bounds of what's actually supported.
 */
export function summarizeScript(roles: Role[]): ScriptSummary {
  const counts: Record<Team, number> = { townsfolk: 0, outsider: 0, minion: 0, demon: 0 };
  for (const role of roles) counts[role.team] += 1;

  const supported: number[] = [];
  for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n += 1) {
    if (canSupportPlayerCount(counts, n)) supported.push(n);
  }

  const warnings: string[] = [];
  if (counts.demon === 0) warnings.push('No Demon - a game cannot be dealt without one.');
  if (counts.minion === 0) warnings.push('No Minions - required from 5 players up.');
  if (supported.length === 0 && counts.demon > 0) {
    warnings.push(
      `Not enough roles to fill any game size (${MIN_PLAYERS}-${MAX_PLAYERS} players). ` +
        'Add more Townsfolk, Minions, or Outsiders.',
    );
  }

  return {
    ...counts,
    total: roles.length,
    minPlayers: supported.length ? supported[0]! : null,
    maxPlayers: supported.length ? supported[supported.length - 1]! : null,
    warnings,
  };
}
