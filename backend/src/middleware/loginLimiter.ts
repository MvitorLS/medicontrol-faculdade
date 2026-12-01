import { NextFunction, Request, Response } from 'express';
import { HttpError } from '../errors';

export const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; resetAt: number }>();

/** Bloqueia por 15 minutos após 10 senhas erradas do mesmo IP para o mesmo e-mail. */
export function loginLimiter(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  for (const [key, entry] of failures) if (entry.resetAt <= now) failures.delete(key);

  const key = `${req.ip}|${String(req.body?.email ?? '').trim().toLowerCase()}`;
  if ((failures.get(key)?.count ?? 0) >= MAX_FAILURES) {
    throw new HttpError(429, 'Muitas tentativas. Aguarde 15 minutos e tente novamente.');
  }
  res.on('finish', () => {
    if (res.statusCode === 401) {
      const entry = failures.get(key) ?? { count: 0, resetAt: Date.now() + WINDOW_MS };
      entry.count += 1;
      failures.set(key, entry);
    } else if (res.statusCode === 200) {
      failures.delete(key);
    }
  });
  next();
}
