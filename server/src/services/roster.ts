import type { Player as PrismaPlayer } from '@prisma/client';
import { MAX_DISPLAY_NAME_LENGTH, MAX_PLAYERS } from 'shared';
import { prisma } from '../db/prisma';
import type { RuntimePlayer, RuntimeState } from '../state/types';
import { generateSessionToken } from './session';

export function toRuntimePlayer(player: PrismaPlayer): RuntimePlayer {
  return {
    id: player.id,
    gameId: player.gameId,
    displayName: player.displayName,
    hasDevice: player.hasDevice,
    socketId: player.socketId,
    sessionToken: player.sessionToken,
    seatPosition: player.seatPosition,
    roleId: player.roleId,
    believedRoleId: player.believedRoleId,
    alignment: player.alignment,
    alive: player.alive,
    ghostVoteUsed: player.ghostVoteUsed,
    butlerMasterId: player.butlerMasterId,
    hostNotes: player.hostNotes,
    isHost: player.isHost,
  };
}

/** Seats a new player at the end of the table. Call inside withGameLock. */
export async function addPlayer(
  state: RuntimeState,
  displayName: string,
  hasDevice: boolean,
): Promise<{ player: RuntimePlayer } | { error: string }> {
  const name = displayName.trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
  if (!name) return { error: 'Display name is required.' };
  if (state.players.size >= MAX_PLAYERS) return { error: `Game is full (max ${MAX_PLAYERS} players).` };
  const nameTaken = [...state.players.values()].some((p) => p.displayName.toLowerCase() === name.toLowerCase());
  if (nameTaken) return { error: `"${name}" is already taken in this game - pick another name.` };

  const player = toRuntimePlayer(
    await prisma.player.create({
      data: {
        gameId: state.game.id,
        displayName: name,
        hasDevice,
        sessionToken: generateSessionToken(),
        seatPosition: state.players.size,
      },
    }),
  );
  state.players.set(player.id, player);
  return { player };
}
