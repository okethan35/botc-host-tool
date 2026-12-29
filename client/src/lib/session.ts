export interface HostSession {
  role: 'host';
  gameId: string;
  hostToken: string;
}

export interface PlayerSession {
  role: 'player';
  gameId: string;
  playerId: string;
  sessionToken: string;
}

export type StoredSession = HostSession | PlayerSession;

/**
 * Host and player sessions are stored apart, so opening a claim link (or joining
 * your own game) on the host's device doesn't overwrite their only host token.
 */
const keyFor = (gameId: string, role: StoredSession['role']) => `botc:session:${role}:${gameId}`;
/** Where both kinds used to be stored; still read so games in progress carry on. */
const legacyKeyFor = (gameId: string) => `botc:session:${gameId}`;

type SessionFor<R extends StoredSession['role']> = Extract<StoredSession, { role: R }>;

function read(key: string): StoredSession | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as StoredSession | null;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  localStorage.setItem(keyFor(session.gameId, session.role), JSON.stringify(session));
}

export function loadSession<R extends StoredSession['role']>(gameId: string, role: R): SessionFor<R> | null {
  const session = read(keyFor(gameId, role)) ?? read(legacyKeyFor(gameId));
  return session?.role === role ? (session as SessionFor<R>) : null;
}

export function clearSession(gameId: string, role: StoredSession['role']): void {
  localStorage.removeItem(keyFor(gameId, role));
  if (read(legacyKeyFor(gameId))?.role === role) localStorage.removeItem(legacyKeyFor(gameId));
}
