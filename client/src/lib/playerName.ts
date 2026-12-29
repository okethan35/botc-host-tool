export type NamedPlayer = { id: string; displayName: string };

export function playerName(players: NamedPlayer[], id: string): string {
  return players.find((p) => p.id === id)?.displayName ?? 'Removed player';
}
