import { useCallback, useState } from 'react';
import { clearSession, loadSession } from '../lib/session';
import type { StoredSession } from '../lib/session';

export function useSessionStorage<R extends StoredSession['role']>(gameId: string, role: R) {
  const [session] = useState(() => loadSession(gameId, role));
  /** Forgets the stored copy only: the caller is about to navigate away and say why. */
  const clear = useCallback(() => clearSession(gameId, role), [gameId, role]);
  return { session, clear };
}
