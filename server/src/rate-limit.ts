import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './http-error.ts';

/**
 * Lets `max` requests with the same key through per window, then answers 429 until the window ends.
 * shortcut: counts are kept in memory, so they reset when the API restarts and are not shared
 * between several API processes; move them to the database or Redis if the API ever runs on several servers.
 */
export function rateLimit(options: {
  max: number;
  windowMs: number;
  key: (req: Request, res: Response) => string;
  message: string;
}) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (hits.size > 10_000) {
      for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
    }
    const key = options.key(req, res);
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + options.windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    if (entry.count > options.max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      throw new HttpError(429, options.message);
    }
    next();
  };
}
