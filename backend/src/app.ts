import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { HttpError } from './errors';
import { authRouter } from './routes/auth';
import { medicationsRouter } from './routes/medications';
import { metricsRouter } from './routes/metrics';
import { prescriptionsRouter } from './routes/prescriptions';
import { scheduleRouter } from './routes/schedule';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // atrás do nginx, req.ip é o IP do visitante
// Front e API usam a mesma origem (proxy do Vite ou nginx). Defina CORS_ORIGIN só se separar os dois.
app.use(cors({ origin: process.env.CORS_ORIGIN || false }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'online', projeto: 'MediControl', banco: 'SQLite (Sequelize)' });
});

app.use('/api/auth', authRouter);
app.use('/api/medications', medicationsRouter);
app.use('/api/prescriptions', prescriptionsRouter);
app.use('/api/metrics', metricsRouter);
app.use('/api', scheduleRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Rota nao encontrada.' });
});

// Tratamento global de erros: sempre responde JSON { error }
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const code = (err as { code?: string })?.code;
  if (code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'Arquivo muito grande (maximo 10 MB).' });
    return;
  }
  if ((err as { type?: string })?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'JSON invalido.' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Erro interno do servidor.' });
});
