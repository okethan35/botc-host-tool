import { SOCKET_EVENTS, sortBySeat } from 'shared';
import { prisma } from '../../db/prisma';
import { addPlayer } from '../../services/roster';
import { generateSessionToken } from '../../services/session';
import { believesTheyAreButler } from '../../services/ownRole';
import { lowerHand, openNomination } from '../../services/voting';
import { checkSeatingConstraints } from '../../services/roleAssignment/effects/seatingConstraint';
import { pickBelievedRole } from '../../services/roleAssignment/believedRole';
import { broadcastGrimoire, broadcastRoster, broadcastVoting, sendOwnRole, signOutPlayer } from '../broadcast';
import { onHost, UserFacingError } from '../on';
import { hostRoom } from '../rooms';
import type { RuntimePlayer, RuntimeState } from '../../state/types';
import type { TypedServer, TypedSocket } from '../types';

function requirePlayer(state: RuntimeState, playerId: string): RuntimePlayer {
  const player = state.players.get(playerId);
  if (!player) throw new UserFacingError('That player is no longer in the game.');
  return player;
}

/** Host-only player-roster mutations (spec features 1, 3, 7) + phantom conversion (spec feature 8/session). */
export function registerPlayerHandlers(io: TypedServer, socket: TypedSocket): void {
  onHost(socket, SOCKET_EVENTS.PLAYER_ADD_PHANTOM, async (state, { displayName }) => {
    const result = await addPlayer(state, displayName, false);
    if ('error' in result) throw new UserFacingError(result.error);
    broadcastRoster(io, state);
    broadcastVoting(io, state);
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_REMOVE, async (state, { playerId }) => {
    requirePlayer(state, playerId);

    // Close the gap left in seatPosition so the ring re-packs around the
    // remaining seats instead of leaving a hole (and a seat number/angle
    // past the new player count) where the removed player used to sit.
    const remaining = sortBySeat([...state.players.values()].filter((p) => p.id !== playerId));

    // An open vote can't be about someone who left, or keep their hand up.
    const open = openNomination(state);
    const cancelled = open?.nomineeId === playerId;
    const hands = open && !cancelled ? lowerHand(open, playerId, state.players.values()) : null;

    await prisma.$transaction([
      prisma.player.delete({ where: { id: playerId } }),
      prisma.player.updateMany({
        where: { gameId: state.game.id, butlerMasterId: playerId },
        data: { butlerMasterId: null },
      }),
      ...remaining.map((player, index) =>
        prisma.player.update({ where: { id: player.id }, data: { seatPosition: index } }),
      ),
      ...(open && cancelled ? [prisma.nomination.delete({ where: { id: open.id } })] : []),
      ...(open && hands
        ? [
            prisma.nomination.update({
              where: { id: open.id },
              data: { voterIds: hands.voterIds, ghostVoterIds: hands.ghostVoterIds },
            }),
          ]
        : []),
    ]);

    state.players.delete(playerId);
    remaining.forEach((player, index) => {
      player.seatPosition = index;
    });
    const formerButlers = remaining.filter((p) => p.butlerMasterId === playerId);
    for (const butler of formerButlers) butler.butlerMasterId = null;
    if (open && cancelled) state.nominations = state.nominations.filter((n) => n !== open);
    if (open && hands) Object.assign(open, hands);

    signOutPlayer(io, playerId, 'The host removed you from this game.');
    broadcastRoster(io, state);
    broadcastVoting(io, state);
    for (const butler of formerButlers) sendOwnRole(io, state, butler);

    // Removing a seat shifts who's adjacent to whom, so re-check any
    // in-play seating-constraint role the same way seats:reorder does.
    const warnings = checkSeatingConstraints(state);
    io.to(hostRoom(state.game.id)).emit(SOCKET_EVENTS.SEATING_WARNING, { warnings });
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_UPDATE_NOTES, async (state, { playerId, hostNotes }) => {
    const player = requirePlayer(state, playerId);
    await prisma.player.update({ where: { id: playerId }, data: { hostNotes } });
    player.hostNotes = hostNotes;
    broadcastGrimoire(io, state);
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_SET_ALIVE, async (state, { playerId, alive }) => {
    const player = requirePlayer(state, playerId);
    // Coming back to life also returns the dead vote, ready for their next death.
    const ghostVoteUsed = alive ? false : player.ghostVoteUsed;
    await prisma.player.update({ where: { id: playerId }, data: { alive, ghostVoteUsed } });
    player.alive = alive;
    player.ghostVoteUsed = ghostVoteUsed;
    broadcastRoster(io, state);
    broadcastVoting(io, state); // the majority threshold just moved
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_SET_GHOST_VOTE, async (state, { playerId, used }) => {
    const player = requirePlayer(state, playerId);
    if (player.alive) throw new UserFacingError('Only dead players have a dead vote to change.');
    await prisma.player.update({ where: { id: playerId }, data: { ghostVoteUsed: used } });
    player.ghostVoteUsed = used;
    broadcastRoster(io, state);
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_SET_BUTLER_MASTER, async (state, { playerId, masterId }) => {
    const player = requirePlayer(state, playerId);
    if (!believesTheyAreButler(state, player)) throw new UserFacingError('Only the Butler has a master.');
    if (masterId) requirePlayer(state, masterId);
    if (masterId === playerId) throw new UserFacingError('The Butler cannot choose themselves.');
    const butlerMasterId = masterId || null;
    await prisma.player.update({ where: { id: playerId }, data: { butlerMasterId } });
    player.butlerMasterId = butlerMasterId;
    broadcastGrimoire(io, state);
    sendOwnRole(io, state, player);
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_SET_ALIGNMENT, async (state, { playerId, alignment }) => {
    const player = requirePlayer(state, playerId);
    await prisma.player.update({ where: { id: playerId }, data: { alignment } });
    player.alignment = alignment;
    broadcastGrimoire(io, state);
    sendOwnRole(io, state, player);
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_SET_ROLE, async (state, { playerId, roleId }) => {
    const player = requirePlayer(state, playerId);
    const role = roleId ? state.roles.find((r) => r.id === roleId) : undefined;
    if (roleId && !role) throw new UserFacingError('That role is not on this script.');

    // A role that thinks it's something else needs the same "what do they
    // believe they are" step the automated pipeline does - otherwise the
    // player would just see "Drunk" outright, which defeats the mechanic.
    const inPlay = new Set([...state.players.values()].flatMap((p) => (p.roleId ? [p.roleId] : [])));
    const believedRoleId = role ? (pickBelievedRole(state, role, inPlay)?.id ?? null) : null;
    // Changing character doesn't change sides, so only fill in a missing alignment.
    const alignment =
      player.alignment ?? (role ? (role.team === 'minion' || role.team === 'demon' ? 'evil' : 'good') : null);

    await prisma.player.update({
      where: { id: playerId },
      data: { roleId: role?.id ?? null, believedRoleId, alignment, butlerMasterId: null },
    });
    Object.assign(player, { roleId: role?.id ?? null, believedRoleId, alignment, butlerMasterId: null });
    broadcastGrimoire(io, state);
    sendOwnRole(io, state, player);
  });

  onHost(socket, SOCKET_EVENTS.PLAYER_CONVERT_TO_REAL, async (state, { playerId }) => {
    const player = requirePlayer(state, playerId);

    // Issues a *new* session token, invalidating any old one, delivered as a claim link/QR.
    const sessionToken = generateSessionToken();
    await prisma.player.update({ where: { id: playerId }, data: { sessionToken, hasDevice: true } });
    player.sessionToken = sessionToken;
    player.hasDevice = true;
    signOutPlayer(io, playerId, 'This seat was moved to another device.');

    const clientOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
    const claimUrl = `${clientOrigin}/claim/${state.game.id}/${playerId}/${sessionToken}`;
    io.to(hostRoom(state.game.id)).emit(SOCKET_EVENTS.PLAYER_CONVERSION_READY, { playerId, claimUrl, sessionToken });
    broadcastRoster(io, state);
  });
}
