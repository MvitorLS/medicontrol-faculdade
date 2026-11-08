import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { HttpError } from '../errors';

const isProd = process.env.NODE_ENV === 'production';
if (isProd && !process.env.JWT_SECRET) {
  throw new Error('Defina JWT_SECRET para rodar em producao.');
}
export const JWT_SECRET = process.env.JWT_SECRET || 'medicontrol-dev-secret-nao-usar-em-producao';

declare module 'express-serve-static-core' {
  interface Request {
    userId: number;
  }
}

export function signToken(userId: number): string {
  return jwt.sign({ sub: String(userId) }, JWT_SECRET, { expiresIn: '7d' });
}

export function authRequired(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Token nao informado.');
  try {
    const payload = jwt.verify(token, JWT_SECRET) as unknown as { sub: string };
    req.userId = Number(payload.sub);
    next();
  } catch {
    throw new HttpError(401, 'Sessao expirada. Entre novamente.');
  }
}
