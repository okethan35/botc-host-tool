import type { Alignment } from './role';

/** Full player record as seen by the host grimoire - includes role, alignment, notes. */
export interface Player {
  id: string;
  gameId: string;
  displayName: string;
  hasDevice: boolean;
  seatPosition: number;
  roleId: string | null;
  /** Set only for roles that think they are something else (Drunk, Marionette,
   * Lunatic) - the role this player has been secretly told they are. Never sent to the player themselves, host-only. */
  believedRoleId: string | null;
  alignment: Alignment | null;
  alive: boolean;
  /** True once a dead player has spent their one remaining vote. */
  ghostVoteUsed: boolean;
  /** Butler only: the player they must follow when voting. Host-only. */
  butlerMasterId: string | null;
  hostNotes: string;
  isHost: boolean;
}

/** Player fields safe to broadcast to everyone (public board) - no role/alignment/notes. */
export interface PublicPlayer {
  id: string;
  displayName: string;
  hasDevice: boolean;
  seatPosition: number;
  alive: boolean;
  ghostVoteUsed: boolean;
  isHost: boolean;
}

/** What an individual player is told about themselves once a role is assigned. */
export interface OwnRoleReveal {
  roleId: string;
  roleName: string;
  team: string;
  abilityText: string;
  faqText: string;
  iconUrl: string | null;
  /** The player's own current alignment - independent of role's default team (e.g. Recluse). */
  alignment: Alignment;
  /** Butler only: whose vote they have to follow, once the host records it. */
  butlerMasterId: string | null;
}

/** Neighbor lookup result for a given seat, used by grimoire + night-order checklist. */
export interface SeatNeighbors {
  left: PublicPlayer | null;
  right: PublicPlayer | null;
}
