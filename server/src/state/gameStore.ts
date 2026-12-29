import type { Game as PrismaGame } from '@prisma/client';
import { prisma } from '../db/prisma';
import { toSharedRole } from '../services/roles';
import { toRuntimePlayer } from '../services/roster';
import type { RuntimeGame, RuntimeState } from './types';

/** In-memory Map<gameId, RuntimeState> - the single source of truth while the process is up. */
const store = new Map<string, RuntimeState>();

function toRuntimeGame(game: PrismaGame & { script?: { name: string } }): RuntimeGame {
  return {
    id: game.id,
    code: game.code,
    hostToken: game.hostToken,
    scriptId: game.scriptId,
    scriptName: game.script?.name ?? game.scriptId,
    phase: game.phase,
    nightNumber: game.nightNumber,
    createdAt: game.createdAt.toISOString(),
  };
}

/** Returns cached state without touching the DB, or undefined if not hydrated yet. */
export function getCachedGameState(gameId: string): RuntimeState | undefined {
  return store.get(gameId);
}

/** Loads in progress, so a table reconnecting all at once shares one copy of the state. */
const loading = new Map<string, Promise<RuntimeState | null>>();

/** Loads (and caches) a game's full runtime state from Postgres by id. */
export async function loadGameState(gameId: string): Promise<RuntimeState | null> {
  const cached = store.get(gameId);
  if (cached) return cached;

  const inFlight = loading.get(gameId);
  if (inFlight) return inFlight;
  const load = hydrate(gameId).finally(() => loading.delete(gameId));
  loading.set(gameId, load);
  return load;
}

async function hydrate(gameId: string): Promise<RuntimeState | null> {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: { players: true, script: { select: { name: true } } },
  });
  if (!game) return null;

  const dealtRoleIds = game.players.flatMap((p) => [p.roleId, p.believedRoleId]).filter((id) => id !== null);
  const [roles, progress, nominations] = await Promise.all([
    // A game's roles are those its script selects, plus any already dealt: a
    // saved script can be edited after the game started.
    prisma.role.findMany({
      where: { OR: [{ scripts: { some: { scriptId: game.scriptId } } }, { id: { in: dealtRoleIds } }] },
      orderBy: [{ team: 'asc' }, { name: 'asc' }],
    }),
    prisma.nightOrderProgress.findMany({ where: { gameId } }),
    prisma.nomination.findMany({ where: { gameId }, orderBy: { createdAt: 'asc' } }),
  ]);

  const state: RuntimeState = {
    game: toRuntimeGame(game),
    players: new Map(game.players.map((p) => [p.id, toRuntimePlayer(p)])),
    roles: roles.map(toSharedRole),
    nightOrderProgress: new Map(progress.map((p) => [`${p.nightNumber}:${p.roleId}`, p.checked])),
    nominations: nominations.map(({ gameId: _gameId, createdAt: _createdAt, ...nomination }) => nomination),
  };
  store.set(gameId, state);
  return state;
}

/** Loads (and caches) a game's full runtime state from Postgres by join code. */
export async function loadGameStateByCode(code: string): Promise<RuntimeState | null> {
  for (const state of store.values()) {
    if (state.game.code === code) return state;
  }
  const game = await prisma.game.findUnique({ where: { code } });
  if (!game) return null;
  return loadGameState(game.id);
}
