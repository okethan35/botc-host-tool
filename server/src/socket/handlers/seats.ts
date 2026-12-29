import { SOCKET_EVENTS } from 'shared';
import { prisma } from '../../db/prisma';
import { checkSeatingConstraints } from '../../services/roleAssignment/effects/seatingConstraint';
import { broadcastRoster } from '../broadcast';
import { onHost } from '../on';
import { hostRoom } from '../rooms';
import type { TypedServer, TypedSocket } from '../types';

/** Seat drag-reorder (spec feature 4) - rewrites all seatPositions in one transaction. */
export function registerSeatsHandlers(io: TypedServer, socket: TypedSocket): void {
  onHost(socket, SOCKET_EVENTS.SEATS_REORDER, async (state, { orderedPlayerIds }) => {
    const currentIds = new Set(state.players.keys());
    const incomingIds = new Set(orderedPlayerIds);
    const validPayload =
      orderedPlayerIds.length === currentIds.size && [...currentIds].every((id) => incomingIds.has(id));

    if (!validPayload) {
      socket.emit(SOCKET_EVENTS.ERROR, {
        message: 'The player list changed while you were reordering. Please try again.',
        code: 'INVALID_SEAT_ORDER',
      });
      return;
    }

    await prisma.$transaction(
      orderedPlayerIds.map((playerId, index) =>
        prisma.player.update({ where: { id: playerId }, data: { seatPosition: index } }),
      ),
    );

    orderedPlayerIds.forEach((playerId, index) => {
      const player = state.players.get(playerId);
      if (player) player.seatPosition = index;
    });

    broadcastRoster(io, state);

    // Non-blocking re-check for any in-play role carrying a seatingConstraint effect.
    const warnings = checkSeatingConstraints(state);
    io.to(hostRoom(state.game.id)).emit(SOCKET_EVENTS.SEATING_WARNING, { warnings });
  });
}
