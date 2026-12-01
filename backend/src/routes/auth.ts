import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { UniqueConstraintError } from 'sequelize';
import { HttpError } from '../errors';
import { authRequired, signToken } from '../middleware/auth';
import { loginLimiter } from '../middleware/loginLimiter';
import { User } from '../models';

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u: User) => ({ id: u.id, name: u.name, email: u.email });

authRouter.post('/register', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (name.length < 2) throw new HttpError(400, 'Informe seu nome.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail invalido.');
  if (password.length < 6) throw new HttpError(400, 'A senha precisa ter ao menos 6 caracteres.');
  if (bcrypt.truncates(password)) throw new HttpError(400, 'A senha pode ter no máximo 72 bytes.');
  const duplicated = new HttpError(409, 'Ja existe uma conta com esse e-mail.');
  if (await User.findOne({ where: { email } })) throw duplicated;

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash }).catch((err: unknown) => {
    // dois cadastros simultâneos: a restrição UNIQUE do banco barra o segundo
    throw err instanceof UniqueConstraintError ? duplicated : err;
  });
  res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
});

authRouter.post('/login', loginLimiter, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const user = await User.findOne({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  res.json({ token: signToken(user.id), user: publicUser(user) });
});

authRouter.get('/me', authRequired, async (req, res) => {
  const user = await User.findByPk(req.userId);
  if (!user) throw new HttpError(401, 'Usuario nao encontrado.');
  res.json({ user: publicUser(user) });
});
