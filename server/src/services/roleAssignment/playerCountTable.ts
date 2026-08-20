import { PLAYER_COUNT_TABLE } from 'shared';
import type { TeamComposition } from 'shared';

// The table itself lives in shared so the client's script builder can compute
// which player counts a selection supports without duplicating it here.
export { PLAYER_COUNT_TABLE };

export function getBaseComposition(playerCount: number): TeamComposition {
  const composition = PLAYER_COUNT_TABLE[playerCount];
  if (!composition) {
    throw new Error(`No role table entry for ${playerCount} players (supported range: 5-15)`);
  }
  return { ...composition };
}
