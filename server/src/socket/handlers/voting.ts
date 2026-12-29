import { SOCKET_EVENTS, voteBlockReason } from 'shared';
import type { Nomination } from 'shared';
import { prisma } from '../../db/prisma';
import { withGameLock } from '../../state/gameLock';
import type { RuntimeState } from '../../state/types';
import { currentVotesNeeded, lowerHand, openNomination, raiseHand } from '../../services/voting';
import { broadcastRoster, broadcastVoting } from '../broadcast';
import { on, onHost, UserFacingError } from '../on';
import { requireHostState, requirePlayerState } from './guards';
import type { TypedServer, TypedSocket } from '../types';

function requireOpenNomination(state: RuntimeState, nominationId: string): Nomination {
  const nomination = openNomination(state);
  if (!nomination || nomination.id !== nominationId) {
    throw new UserFacingError('That vote has already closed.');
  }
  return nomination;
}

/** Nominations and votes. The host opens and closes; everyone sees hands live. */
export function registerVotingHandlers(io: TypedServer, socket: TypedSocket): void {
  onHost(socket, SOCKET_EVENTS.NOMINATION_OPEN, async (state, { nominatorId, nomineeId }) => {
    if (state.game.phase !== 'day') throw new UserFacingError('Nominations can only be opened during the day.');
    if (openNomination(state)) throw new UserFacingError('Finish the current vote first.');
    if (!state.players.has(nomineeId) || (nominatorId && !state.players.has(nominatorId))) {
      throw new UserFacingError('That player is no longer in the game.');
    }

    const row = await prisma.nomination.create({
      data: {
        gameId: state.game.id,
        dayNumber: state.game.nightNumber,
        nominatorId: nominatorId || null,
        nomineeId,
      },
    });
    state.nominations.push({
      id: row.id,
      dayNumber: row.dayNumber,
      nominatorId: row.nominatorId,
      nomineeId: row.nomineeId,
      status: 'open',
      voterIds: [],
      ghostVoterIds: [],
      votesNeeded: 0,
    });
    broadcastVoting(io, state);
  });

  onHost(socket, SOCKET_EVENTS.NOMINATION_CLOSE, async (state, { nominationId }) => {
    const nomination = requireOpenNomination(state, nominationId);
    const votesNeeded = currentVotesNeeded(state);
    // Someone revived mid-vote voted as a living player after all.
    const spentIds = nomination.ghostVoterIds.filter((id) => state.players.get(id)?.alive === false);

    await prisma.$transaction([
      prisma.nomination.update({ where: { id: nominationId }, data: { status: 'closed', votesNeeded, ghostVoterIds: spentIds } }),
      prisma.player.updateMany({ where: { id: { in: spentIds } }, data: { ghostVoteUsed: true } }),
    ]);
    nomination.status = 'closed';
    nomination.votesNeeded = votesNeeded;
    nomination.ghostVoterIds = spentIds;
    for (const id of spentIds) state.players.get(id)!.ghostVoteUsed = true;

    broadcastVoting(io, state);
    broadcastRoster(io, state);
  });

  onHost(socket, SOCKET_EVENTS.NOMINATION_CANCEL, async (state, { nominationId }) => {
    requireOpenNomination(state, nominationId);
    await prisma.nomination.delete({ where: { id: nominationId } });
    state.nominations = state.nominations.filter((n) => n.id !== nominationId);
    broadcastVoting(io, state);
  });

  on(socket, SOCKET_EVENTS.VOTE_SET, async ({ nominationId, raised, playerId }) => {
    // The host can move anyone's hand (phantoms have no phone); players only their own.
    const isHost = socket.data.role === 'host';
    const context = isHost ? { state: requireHostState(socket), playerId } : requirePlayerState(socket);
    const state = context?.state;
    if (!context || !state) return;

    await withGameLock(state.game.id, async () => {
      const nomination = requireOpenNomination(state, nominationId);
      const player = context.playerId ? state.players.get(context.playerId) : undefined;
      if (!player) throw new UserFacingError('That player is no longer in the game.');

      if (raised) {
        const blocked = voteBlockReason(player, nomination.voterIds);
        if (blocked === 'ghostVoteUsed') {
          throw new UserFacingError(`${player.displayName} has already used their dead vote.`);
        }
        // The storyteller's call overrides the Butler rule.
        if (blocked === 'butlerWaiting' && !isHost) {
          throw new UserFacingError('Your master has to vote before you can.');
        }
      }

      const hands = raised
        ? raiseHand(nomination, player)
        : lowerHand(nomination, player.id, state.players.values());
      await prisma.nomination.update({
        where: { id: nominationId },
        data: { voterIds: hands.voterIds, ghostVoterIds: hands.ghostVoterIds },
      });
      nomination.voterIds = hands.voterIds;
      nomination.ghostVoterIds = hands.ghostVoterIds;
      broadcastVoting(io, state);
    });
  });
}
