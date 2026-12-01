import { Router } from 'express';
import { HttpError } from '../errors';
import { authRequired } from '../middleware/auth';
import { METRIC_TYPES, Metric, MetricType } from '../models';

export const metricsRouter = Router();
metricsRouter.use(authRequired);

// Limites de sanidade (evita digitar 1200 no lugar de 120)
const RANGES: Record<MetricType, { min: number; max: number; label: string }> = {
  pressao: { min: 50, max: 260, label: 'Pressao sistolica' },
  glicemia: { min: 20, max: 600, label: 'Glicemia' },
  frequencia: { min: 20, max: 240, label: 'Frequencia cardiaca' },
  peso: { min: 2, max: 500, label: 'Peso' },
};

const view = (m: Metric) => ({
  id: m.id,
  type: m.type,
  value: m.value,
  value2: m.value2,
  measuredAt: m.measuredAt.toISOString(),
  note: m.note,
});

metricsRouter.get('/', async (req, res) => {
  const where: { userId: number; type?: MetricType } = { userId: req.userId };
  if (req.query.type) {
    const type = String(req.query.type) as MetricType;
    if (!METRIC_TYPES.includes(type)) throw new HttpError(400, 'Tipo de metrica invalido.');
    where.type = type;
  }
  const limit = Math.min(Math.max(1, Math.trunc(Number(req.query.limit)) || 100), 500);
  const rows = await Metric.findAll({ where, order: [['measuredAt', 'DESC']], limit });
  res.json(rows.map(view));
});

metricsRouter.post('/', async (req, res) => {
  const type = String(req.body?.type ?? '') as MetricType;
  if (!METRIC_TYPES.includes(type)) throw new HttpError(400, 'Tipo de metrica invalido.');

  const value = Number(req.body?.value);
  const range = RANGES[type];
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    throw new HttpError(400, `${range.label} deve estar entre ${range.min} e ${range.max}.`);
  }

  let value2: number | null = null;
  if (type === 'pressao') {
    value2 = Number(req.body?.value2);
    if (!Number.isFinite(value2) || value2 < 30 || value2 > 160) {
      throw new HttpError(400, 'Pressao diastolica deve estar entre 30 e 160.');
    }
    if (value2 >= value) throw new HttpError(400, 'A sistolica deve ser maior que a diastolica.');
  }

  const measuredAt = req.body?.measuredAt ? new Date(String(req.body.measuredAt)) : new Date();
  if (Number.isNaN(measuredAt.getTime())) throw new HttpError(400, 'Data da medicao invalida.');

  const metric = await Metric.create({
    userId: req.userId,
    type,
    value,
    value2,
    measuredAt,
    note: String(req.body?.note ?? '').trim().slice(0, 200) || null,
  });
  res.status(201).json(view(metric));
});

metricsRouter.delete('/:id', async (req, res) => {
  const metric = await Metric.findOne({ where: { id: Number(req.params.id), userId: req.userId } });
  if (!metric) throw new HttpError(404, 'Medicao nao encontrada.');
  await metric.destroy();
  res.status(204).end();
});
