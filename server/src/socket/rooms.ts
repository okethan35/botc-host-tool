export function gameRoom(gameId: string): string {
  return `game:${gameId}`;
}

export function hostRoom(gameId: string): string {
  return `game:${gameId}:host`;
}

/** Every connection a single player has open (e.g. two tabs, or mid-reconnect). */
export function playerRoom(playerId: string): string {
  return `player:${playerId}`;
}
