import { Router } from 'express';
import { TROUBLE_BREWING_SCRIPT_ID } from 'shared';
import { prisma } from '../db/prisma';
import { generateUniqueJoinCode } from '../services/joinCode';
import { addPlayer } from '../services/roster';
import { generateHostToken } from '../services/session';
import { withGameLock } from '../state/gameLock';
import { loadGameStateByCode } from '../state/gameStore';
import { broadcastRoster } from '../socket/broadcast';
import { getIO } from '../socket/ioInstance';

export const gamesRouter = Router();

/** POST /api/games - host creates a game, gets back a join code + hostToken. */
gamesRouter.post('/games', async (req, res) => {
  try {
    const scriptId = typeof req.body?.scriptId === 'string' ? req.body.scriptId : TROUBLE_BREWING_SCRIPT_ID;

    const script = await prisma.script.findUnique({ where: { id: scriptId } });
    if (!script) {
      res.status(400).json({ error: `Unknown scriptId "${scriptId}".` });
      return;
    }

    const code = await generateUniqueJoinCode();
    const hostToken = generateHostToken();

    const game = await prisma.game.create({
      data: { code, hostToken, scriptId, phase: 'lobby', nightNumber: 0 },
    });

    res.status(201).json({ gameId: game.id, code: game.code, hostToken: game.hostToken });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

/** GET /api/games/:code - public lookup used by the join page to validate a code. */
gamesRouter.get('/games/:code', async (req, res) => {
  try {
    const state = await loadGameStateByCode(req.params.code.toUpperCase());
    if (!state) {
      res.status(404).json({ error: 'Game not found.' });
      return;
    }
    res.json({
      gameId: state.game.id,
      code: state.game.code,
      phase: state.game.phase,
      playerCount: state.players.size,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

/** POST /api/games/:code/join - player joins with a display name, gets a session token. */
gamesRouter.post('/games/:code/join', async (req, res) => {
  try {
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : '';
    const state = await loadGameStateByCode(req.params.code.toUpperCase());
    if (!state) {
      res.status(404).json({ error: 'Game not found.' });
      return;
    }

    const result = await withGameLock(state.game.id, async () =>
      state.game.phase === 'lobby'
        ? addPlayer(state, displayName, true)
        : { error: 'This game has already started - ask the host to add you as a player.' },
    );
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }

    broadcastRoster(getIO(), state);
    const { player } = result;
    res.status(201).json({ gameId: state.game.id, playerId: player.id, sessionToken: player.sessionToken });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
