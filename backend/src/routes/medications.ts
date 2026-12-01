import { Router } from 'express';
import { sequelize } from '../config/database';
import { HttpError, TIME_RE, clientToday, requireDate } from '../errors';
import { authRequired } from '../middleware/auth';
import { DoseLog, MEDICATION_TYPES, Medication, MedicationType } from '../models';
import { ScheduleService } from '../services/ScheduleService';
import { DEFAULT_MIN_STOCK_DAYS, StockService } from '../services/StockService';
import { withStockLock } from '../services/stockLock';

export const medicationsRouter = Router();
medicationsRouter.use(authRequired);

const schedule = new ScheduleService();

function parseBody(body: Record<string, unknown>) {
  const name = String(body.name ?? '').trim();
  if (!name) throw new HttpError(400, 'Informe o nome do medicamento.');

  const type = String(body.type ?? 'comprimido') as MedicationType;
  if (!MEDICATION_TYPES.includes(type)) throw new HttpError(400, 'Tipo de medicamento invalido.');

  const quantity = Number(body.quantity ?? 0);
  const unitsPerDose = Number(body.unitsPerDose ?? 1);
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new HttpError(400, 'A quantidade deve ser um numero inteiro maior ou igual a zero.');
  }
  if (!Number.isInteger(unitsPerDose) || unitsPerDose < 1) {
    throw new HttpError(400, 'Unidades por dose deve ser ao menos 1.');
  }

  const initialRaw = body.initialQuantity;
  const initialQuantity = initialRaw === undefined || initialRaw === '' || initialRaw === null ? undefined : Number(initialRaw);
  if (initialQuantity !== undefined && (!Number.isInteger(initialQuantity) || initialQuantity < 0)) {
    throw new HttpError(400, 'A quantidade inicial deve ser um numero inteiro maior ou igual a zero.');
  }
  const minRaw = body.minStock;
  const minStock = minRaw === undefined || minRaw === '' || minRaw === null ? undefined : Number(minRaw);
  if (minStock !== undefined && (!Number.isInteger(minStock) || minStock < 0)) {
    throw new HttpError(400, 'A quantidade minima deve ser um numero inteiro maior ou igual a zero.');
  }

  const times = Array.isArray(body.times) ? (body.times as unknown[]).map(String) : [];
  if (times.length === 0) throw new HttpError(400, 'Informe ao menos um horario.');
  if (times.some((t) => !TIME_RE.test(t))) throw new HttpError(400, 'Horario invalido (use HH:MM).');
  const uniqueTimes = [...new Set(times)].sort();

  const startDate = requireDate(body.startDate, 'startDate');
  const endRaw = body.endDate;
  const endDate = endRaw ? requireDate(endRaw, 'endDate') : null;
  if (endDate && endDate < startDate) {
    throw new HttpError(400, 'A data de termino nao pode ser anterior ao inicio.');
  }

  const notes = String(body.notes ?? '').trim().slice(0, 500) || null;
  return {
    name: name.slice(0, 120),
    type,
    dosage: String(body.dosage ?? '').trim().slice(0, 60),
    quantity,
    initialQuantity: initialQuantity ?? quantity,
    minStock: minStock ?? uniqueTimes.length * unitsPerDose * DEFAULT_MIN_STOCK_DAYS,
    unitsPerDose,
    times: uniqueTimes,
    startDate,
    endDate,
    notes,
  };
}

async function findOwned(userId: number, id: unknown): Promise<Medication> {
  const med = await Medication.findOne({ where: { id: Number(id), userId } });
  if (!med) throw new HttpError(404, 'Medicamento nao encontrado.');
  return med;
}

medicationsRouter.get('/', async (req, res) => {
  const meds = await Medication.findAll({ where: { userId: req.userId }, order: [['name', 'ASC']] });
  res.json(meds.map(StockService.describe));
});

medicationsRouter.post('/', async (req, res) => {
  const med = await Medication.create({ userId: req.userId, ...parseBody(req.body ?? {}) });
  res.status(201).json(StockService.describe(med));
});

medicationsRouter.put('/:id', async (req, res) => {
  const data = parseBody(req.body ?? {});
  const today = clientToday(req.body?.today);
  const med = await withStockLock(async () => {
    const current = await findOwned(req.userId, req.params.id);
    const timesChanged = current.times.join() !== data.times.join();
    await sequelize.transaction(async (transaction) => {
      if (timesChanged) await schedule.freezePast(current, today, transaction);
      await current.update(timesChanged ? { ...data, scheduleSince: today } : data, { transaction });
    });
    return current;
  });
  res.json(StockService.describe(med));
});

medicationsRouter.delete('/:id', async (req, res) => {
  await withStockLock(async () => {
    const med = await findOwned(req.userId, req.params.id);
    await sequelize.transaction(async (transaction) => {
      await DoseLog.destroy({ where: { medicationId: med.id }, transaction });
      await med.destroy({ transaction });
    });
  });
  res.status(204).end();
});

// Repor estoque (soma unidades)
medicationsRouter.post('/:id/restock', async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isInteger(amount) || amount < 1 || amount > 10000) {
    throw new HttpError(400, 'Informe uma quantidade valida para repor.');
  }
  const med = await withStockLock(async () => {
    const current = await findOwned(req.userId, req.params.id);
    return current.update({ quantity: current.quantity + amount });
  });
  res.json(StockService.describe(med));
});
