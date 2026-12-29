import { SOCKET_EVENTS } from 'shared';
import { assignRoles } from '../../services/roleAssignment';
import { listPending, resolvePending } from '../../services/roleAssignment/pendingChoices';
import { on } from '../on';
import { hostRoom } from '../rooms';
import { requireHostState } from './guards';
import type { TypedServer, TypedSocket } from '../types';

/**
 * Triggers/resumes the round-based role assignment pipeline (build plan section
 * 5a). Not `onHost`: a deal can wait on the host's answer indefinitely, so it
 * only takes the game lock for its final write.
 */
export function registerRolesHandlers(io: TypedServer, socket: TypedSocket): void {
  on(socket, SOCKET_EVENTS.ROLES_ASSIGN, async () => {
    const state = requireHostState(socket);
    if (!state) return;
    await assignRoles(state, io);
  });

  on(socket, SOCKET_EVENTS.ROLES_SETUP_CHOICE_ANSWER, ({ roleId, chosenValue }) => {
    const state = requireHostState(socket);
    if (!state) return;
    resolvePending(state.game.id, roleId, chosenValue);
    io.to(hostRoom(state.game.id)).emit(SOCKET_EVENTS.ROLES_SETUP_CHOICE_REQUIRED, {
      pending: listPending(state.game.id),
    });
  });
}
