import type { PendingSetupChoice } from 'shared';

/**
 * In-memory map backing the host-choice pause/resume flow: gameId -> choices
 * awaiting a `roles:setupChoiceAnswer`. The assignment pipeline `Promise.all`s
 * a batch of `registerPending(...)` calls; each resolves independently as
 * `resolvePending(...)` is invoked by the socket handler, which is the
 * concrete mechanism for "pausing mid-draw" - no timers, no polling.
 */
interface PendingEntry {
  choice: PendingSetupChoice;
  resolve: (chosenValue: number | null) => void;
}

const pendingByGame = new Map<string, PendingEntry[]>();

/** Resolves with the host's answer, or null if this deal was superseded. */
export function registerPending(gameId: string, choice: PendingSetupChoice): Promise<number | null> {
  return new Promise((resolve) => {
    pendingByGame.set(gameId, [...(pendingByGame.get(gameId) ?? []), { choice, resolve }]);
  });
}

export function resolvePending(gameId: string, roleId: string, chosenValue: number): void {
  const list = pendingByGame.get(gameId) ?? [];
  const entry = list.find((p) => p.choice.roleId === roleId);
  if (!entry) return;
  pendingByGame.set(gameId, list.filter((p) => p !== entry));
  entry.resolve(chosenValue);
}

/** Unanswered choices, so a host who reloads mid-deal gets asked again. */
export function listPending(gameId: string): PendingSetupChoice[] {
  return (pendingByGame.get(gameId) ?? []).map((p) => p.choice);
}

/** Abandons a paused deal; its registerPending promises resolve null. */
export function cancelPending(gameId: string): void {
  const list = pendingByGame.get(gameId) ?? [];
  pendingByGame.delete(gameId);
  for (const entry of list) entry.resolve(null);
}
