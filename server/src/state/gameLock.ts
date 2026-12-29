const tails = new Map<string, Promise<unknown>>();

/**
 * Runs `task` after every earlier task for the same game has finished.
 * Mutations read in-memory state, await Postgres, then write back, so without
 * this two people joining in the same instant would be given the same seat.
 */
export function withGameLock<T>(gameId: string, task: () => Promise<T>): Promise<T> {
  const previous = tails.get(gameId) ?? Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.catch(() => undefined);
  tails.set(gameId, tail);
  void tail.then(() => {
    if (tails.get(gameId) === tail) tails.delete(gameId);
  });
  return run;
}
