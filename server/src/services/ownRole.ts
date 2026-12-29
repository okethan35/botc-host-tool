import type { Alignment, OwnRoleReveal, Role } from 'shared';
import type { RuntimePlayer, RuntimeState } from '../state/types';

function defaultAlignment(role: Role): Alignment {
  return role.team === 'minion' || role.team === 'demon' ? 'evil' : 'good';
}

/** The role a player has been told they have, which isn't always the real one. */
function revealedRole(state: RuntimeState, player: RuntimePlayer): Role | undefined {
  const roleId = player.believedRoleId ?? player.roleId;
  return state.roles.find((r) => r.id === roleId);
}

/** True for a Drunk who thinks they're the Butler too, so the app never gives them away. */
export function believesTheyAreButler(state: RuntimeState, player: RuntimePlayer): boolean {
  return revealedRole(state, player)?.name === 'Butler';
}

/**
 * What a player is told about themselves once a role is assigned - never
 * their neighbors'. A Drunk, Marionette or Lunatic is told their *believed*
 * role instead; only the host sees both (via the full `Player.roleId` +
 * `Player.believedRoleId` pair).
 */
export function buildOwnRoleReveal(state: RuntimeState, player: RuntimePlayer): OwnRoleReveal | null {
  const role = revealedRole(state, player);
  if (!role) return null;
  const actual = state.roles.find((r) => r.id === player.roleId) ?? role;
  // A Marionette is evil but thinks they're good, and a Lunatic the reverse, so
  // their real alignment would give the game away.
  const wrongAboutSide = defaultAlignment(actual) !== defaultAlignment(role);
  return {
    roleId: role.id,
    roleName: role.name,
    team: role.team,
    abilityText: role.abilityText,
    faqText: role.faqText,
    iconUrl: role.iconUrl,
    alignment: wrongAboutSide ? defaultAlignment(role) : (player.alignment ?? defaultAlignment(role)),
    butlerMasterId: role.name === 'Butler' ? player.butlerMasterId : null,
  };
}
