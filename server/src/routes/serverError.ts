import type { Response } from 'express';

/**
 * Answers an unexpected failure. The details go to the log only: a Prisma error
 * message quotes our source code and settings, and clients show `error` as is.
 */
export function sendServerError(res: Response, err: unknown): void {
  console.error('request failed:', err);
  res.status(500).json({ error: 'Something went wrong on our end. Please try again in a moment.' });
}
