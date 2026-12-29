import { sortBySeat } from './seating';
import type { SeatedEntity } from './seating';
import type { Nomination } from './types/voting';

/** Votes needed to put a nominee on the block: half the living players, rounded up. */
export function votesNeededFor(livingCount: number): number {
  return Math.max(1, Math.ceil(livingCount / 2));
}

export interface VoterStatus {
  alive: boolean;
  ghostVoteUsed: boolean;
  butlerMasterId: string | null;
}

/**
 * Why a player can't raise their hand right now, or null if they can.
 * The Butler's rule is part of their ability, so it ends when they die.
 */
export function voteBlockReason(
  voter: VoterStatus,
  raisedIds: readonly string[],
): 'ghostVoteUsed' | 'butlerWaiting' | null {
  if (!voter.alive) return voter.ghostVoteUsed ? 'ghostVoteUsed' : null;
  if (voter.butlerMasterId && !raisedIds.includes(voter.butlerMasterId)) return 'butlerWaiting';
  return null;
}

/** Players in counting order: clockwise from the nominee's neighbor, nominee last. */
export function voteCountingOrder<T extends SeatedEntity & { id: string }>(players: T[], nomineeId: string): T[] {
  const sorted = sortBySeat(players);
  const index = sorted.findIndex((p) => p.id === nomineeId);
  if (index === -1) return sorted;
  return [...sorted.slice(index + 1), ...sorted.slice(0, index + 1)];
}

/**
 * The nomination currently on the block for a day: the highest closed tally
 * that met its threshold. A tie for highest means nobody is about to die.
 */
export function nominationOnBlock(nominations: Nomination[], dayNumber: number): Nomination | null {
  const passed = nominations.filter(
    (n) => n.dayNumber === dayNumber && n.status === 'closed' && n.voterIds.length >= n.votesNeeded,
  );
  const highest = Math.max(0, ...passed.map((n) => n.voterIds.length));
  const leaders = passed.filter((n) => n.voterIds.length === highest);
  return leaders.length === 1 ? leaders[0]! : null;
}
