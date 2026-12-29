import { SOCKET_EVENTS } from 'shared';
import { buildOwnRoleReveal } from '../services/ownRole';
import { buildBoardUpdate, toHostPlayer } from '../services/publicBoard';
import { toPublicNominations } from '../services/voting';
import type { RuntimePlayer, RuntimeState } from '../state/types';
import { gameRoom, hostRoom, playerRoom } from './rooms';
import type { TypedServer } from './types';

export function broadcastGrimoire(io: TypedServer, state: RuntimeState): void {
  io.to(hostRoom(state.game.id)).emit(SOCKET_EVENTS.GRIMOIRE_UPDATE, {
    players: [...state.players.values()].map(toHostPlayer),
  });
}

/** Public board plus host grimoire, for changes everyone can see. */
export function broadcastRoster(io: TypedServer, state: RuntimeState): void {
  io.to(gameRoom(state.game.id)).emit(SOCKET_EVENTS.BOARD_UPDATE, buildBoardUpdate(state));
  broadcastGrimoire(io, state);
}

export function broadcastVoting(io: TypedServer, state: RuntimeState): void {
  io.to(gameRoom(state.game.id)).emit(SOCKET_EVENTS.VOTING_UPDATE, { nominations: toPublicNominations(state) });
}

/** Tells one player, privately, what they currently know about themselves. */
export function sendOwnRole(io: TypedServer, state: RuntimeState, player: RuntimePlayer): void {
  io.to(playerRoom(player.id)).emit(SOCKET_EVENTS.PLAYER_ROLE_ASSIGNED, buildOwnRoleReveal(state, player));
}

/** Ends every session a player's old token was used for. */
export function signOutPlayer(io: TypedServer, playerId: string, reason: string): void {
  const room = playerRoom(playerId);
  io.to(room).emit(SOCKET_EVENTS.SESSION_INVALID, { reason });
  io.in(room).disconnectSockets();
}
