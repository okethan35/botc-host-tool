import { SOCKET_EVENTS } from 'shared';
import { prisma } from '../../db/prisma';
import { toPublicGame } from '../../services/publicBoard';
import { buildNightOrderChecklist } from '../../services/nightOrder';
import { openNomination } from '../../services/voting';
import { broadcastRoster, broadcastVoting } from '../broadcast';
import { onHost, UserFacingError } from '../on';
import { gameRoom, hostRoom } from '../rooms';
import type { TypedServer, TypedSocket } from '../types';

/** Phase control (spec feature 5) - lobby -> night -> day -> night... broadcast to everyone. */
export function registerPhaseHandlers(io: TypedServer, socket: TypedSocket): void {
  onHost(socket, SOCKET_EVENTS.PHASE_CHANGE, async (state, { phase }) => {
    const gameId = state.game.id;

    if (phase === 'lobby') {
      // Back to before night 1: the day/night count and votes start over.
      await prisma.$transaction([
        prisma.game.update({ where: { id: gameId }, data: { phase, nightNumber: 0 } }),
        prisma.nightOrderProgress.deleteMany({ where: { gameId } }),
        prisma.nomination.deleteMany({ where: { gameId } }),
        prisma.player.updateMany({ where: { gameId }, data: { ghostVoteUsed: false } }),
      ]);
      state.game.phase = phase;
      state.game.nightNumber = 0;
      state.nightOrderProgress.clear();
      state.nominations = [];
      for (const player of state.players.values()) player.ghostVoteUsed = false;

      io.to(gameRoom(gameId)).emit(SOCKET_EVENTS.PHASE_CHANGED, { game: toPublicGame(state) });
      broadcastRoster(io, state);
      broadcastVoting(io, state);
      return;
    }

    const enteringNight = phase === 'night' && state.game.phase !== 'night';
    if (enteringNight && openNomination(state)) {
      throw new UserFacingError('A vote is still open. Close or cancel it before starting the night.');
    }
    const nightNumber = enteringNight ? state.game.nightNumber + 1 : state.game.nightNumber;

    await prisma.game.update({ where: { id: gameId }, data: { phase, nightNumber } });
    state.game.phase = phase;
    state.game.nightNumber = nightNumber;

    io.to(gameRoom(gameId)).emit(SOCKET_EVENTS.PHASE_CHANGED, { game: toPublicGame(state) });

    if (enteringNight) {
      const items = buildNightOrderChecklist(state, nightNumber);
      io.to(hostRoom(gameId)).emit(SOCKET_EVENTS.NIGHT_ORDER_LIST, { nightNumber, items });
    }
  });
}
