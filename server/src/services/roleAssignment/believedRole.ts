import type { Role, Team } from 'shared';
import type { RuntimeState } from '../../state/types';

/** Roles that must never be told their real identity, and what they take themselves for. */
const BELIEVED_TEAM: Record<string, Team> = {
  Drunk: 'townsfolk',
  Marionette: 'townsfolk',
  Lunatic: 'demon',
};

/**
 * Picks the role a Drunk, Marionette or Lunatic is secretly told they are;
 * null for every other role. Prefers one that's NOT in play this game
 * (`inPlayRoleIds` is normally the set of roles actually assigned), falling
 * back to any role of the right team if they all are.
 */
export function pickBelievedRole(state: RuntimeState, role: Role, inPlayRoleIds: Set<string>): Role | null {
  const team = BELIEVED_TEAM[role.name];
  if (!team) return null;
  const candidates = state.roles.filter((r) => r.team === team);
  const notInPlay = candidates.filter((r) => !inPlayRoleIds.has(r.id));
  const pool = notInPlay.length > 0 ? notInPlay : candidates;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}
