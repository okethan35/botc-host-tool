import { votesNeededFor } from 'shared';
import type { Nomination } from 'shared';
import type { RuntimePlayer, RuntimeState } from '../state/types';

export function openNomination(state: RuntimeState): Nomination | undefined {
  return state.nominations.find((n) => n.status === 'open');
}

export function currentVotesNeeded(state: RuntimeState): number {
  return votesNeededFor([...state.players.values()].filter((p) => p.alive).length);
}

/** Closed votes keep their frozen threshold; an open one tracks who's alive now. */
export function toPublicNominations(state: RuntimeState): Nomination[] {
  return state.nominations.map((n) =>
    n.status === 'open' ? { ...n, votesNeeded: currentVotesNeeded(state) } : n,
  );
}

type Hands = Pick<Nomination, 'voterIds' | 'ghostVoterIds'>;

export function raiseHand(hands: Hands, player: RuntimePlayer): Hands {
  if (hands.voterIds.includes(player.id)) return hands;
  return {
    voterIds: [...hands.voterIds, player.id],
    ghostVoterIds: player.alive ? hands.ghostVoterIds : [...hands.ghostVoterIds, player.id],
  };
}

/** Lowers a hand, along with that of any living Butler who was following it. */
export function lowerHand(hands: Hands, playerId: string, players: Iterable<RuntimePlayer>): Hands {
  const roster = [...players];
  let next: Hands = {
    voterIds: hands.voterIds.filter((id) => id !== playerId),
    ghostVoterIds: hands.ghostVoterIds.filter((id) => id !== playerId),
  };
  for (const player of roster) {
    if (player.alive && player.butlerMasterId === playerId && next.voterIds.includes(player.id)) {
      next = lowerHand(next, player.id, roster);
    }
  }
  return next;
}
