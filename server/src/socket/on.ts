import { SOCKET_EVENTS } from 'shared';
import type { ClientToServerEvents } from 'shared';
import { withGameLock } from '../state/gameLock';
import type { RuntimeState } from '../state/types';
import { requireHostState } from './handlers/guards';
import type { TypedSocket } from './types';

type EventName = keyof ClientToServerEvents;
type PayloadOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[0];

/** An expected refusal whose message is meant for whoever sent the event. */
export class UserFacingError extends Error {}

/**
 * Registers an event handler whose failures are reported to the sender. A
 * rejected handler would otherwise be an unhandled rejection, which takes the
 * whole process down and every other game with it.
 */
export function on<E extends EventName>(
  socket: TypedSocket,
  event: E,
  handler: (payload: PayloadOf<E>) => void | Promise<void>,
): void {
  const listener = async (payload: PayloadOf<E>) => {
    try {
      await handler(payload);
    } catch (err) {
      if (err instanceof UserFacingError) {
        socket.emit(SOCKET_EVENTS.ERROR, { message: err.message });
        return;
      }
      console.error(`${event} failed:`, err);
      socket.emit(SOCKET_EVENTS.ERROR, { message: 'Something went wrong. Please try that again.' });
    }
  };
  // socket.io's conditional listener types can't be resolved for a generic E.
  socket.on(event, listener as never);
}

/** `on` for host-only events, run one at a time per game. */
export function onHost<E extends EventName>(
  socket: TypedSocket,
  event: E,
  handler: (state: RuntimeState, payload: PayloadOf<E>) => void | Promise<void>,
): void {
  on(socket, event, async (payload) => {
    const state = requireHostState(socket);
    if (!state) return;
    await withGameLock(state.game.id, async () => handler(state, payload));
  });
}
