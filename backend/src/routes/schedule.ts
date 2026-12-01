import { Request, Router } from 'express';
import { HttpError, TIME_RE, clientToday, requireDate } from '../errors';
import { authRequired } from '../middleware/auth';
import { DoseLog, DoseStatus, Medication } from '../models';
import { sequelize } from '../config/database';
import { Clock, ScheduleService, addDays } from '../services/ScheduleService';
import { StatsService } from '../services/StatsService';
import { StockService } from '../services/StockService';
import { withStockLock } from '../services/stockLock';

export const scheduleRouter = Router();
scheduleRouter.use(authRequired);

const schedule = new ScheduleService();
const stats = new StatsService();

/** O cliente informa "hoje" e "agora" no fuso dele. */
function clockFrom(req: Request): Clock {
  const today = requireDate(req.query.today, 'today');
  const now = String(req.query.now ?? '');
  if (!TIME_RE.test(now)) throw new HttpError(400, 'Parametro "now" deve ser HH:MM.');
  return { today, now };
}

function daysParam(req: Request, fallback: number): number {
  const days = Number(req.query.days ?? fallback);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw new HttpError(400, 'Parametro "days" deve estar entre 1 e 90.');
  }
  return days;
}

// Agenda de um dia
scheduleRouter.get('/schedule', async (req, res) => {
  const clock = clockFrom(req);
  const date = req.query.date ? requireDate(req.query.date, 'date') : clock.today;
  res.json(await schedule.day(req.userId, date, clock));
});

// Marcar dose como tomada / pulada / voltar para pendente
scheduleRouter.post('/doses', async (req, res) => {
  const { medicationId, time } = req.body ?? {};
  const date = requireDate(req.body?.date, 'date');
  const rawStatus = String(req.body?.status ?? '');
  if (!['taken', 'skipped', 'snoozed', 'pending'].includes(rawStatus)) {
    throw new HttpError(400, 'Status deve ser taken, skipped, snoozed ou pending.');
  }
  const snoozedUntil = rawStatus === 'snoozed' ? String(req.body?.snoozedUntil ?? '') : null;
  if (rawStatus === 'snoozed' && !TIME_RE.test(snoozedUntil ?? '')) {
    throw new HttpError(400, 'Informe o novo horario da dose adiada (HH:MM).');
  }
  const status = rawStatus as Exclude<DoseStatus, 'missed'> | 'pending';
  if (date > clientToday(req.body?.today)) {
    throw new HttpError(400, 'Doses futuras só podem ser registradas no próprio dia.');
  }

  const med = await withStockLock(async () => {
    const med = await Medication.findOne({ where: { id: Number(medicationId), userId: req.userId } });
    if (!med) throw new HttpError(404, 'Medicamento nao encontrado.');

    await sequelize.transaction(async (transaction) => {
      const existing = await DoseLog.findOne({
        where: { medicationId: med.id, date, time: String(time) },
        transaction,
      });
      if (!existing && !ScheduleService.hasSlot(med, date, String(time))) {
        throw new HttpError(400, 'Essa dose nao existe na agenda desse dia.');
      }
      const wasTaken = existing?.status === 'taken';
      const willBeTaken = status === 'taken';

      // o estoque acompanha as doses tomadas e devolve exatamente o que saiu
      let quantity = med.quantity;
      let unitsDeducted: number | null = null;
      if (willBeTaken) {
        unitsDeducted = wasTaken ? (existing?.unitsDeducted ?? null) : Math.min(quantity, med.unitsPerDose);
        if (!wasTaken) quantity -= unitsDeducted as number;
      } else if (wasTaken) {
        quantity += existing?.unitsDeducted ?? med.unitsPerDose;
      }

      const values = {
        takenAt: willBeTaken ? ((wasTaken ? existing?.takenAt : null) ?? new Date()) : null,
        snoozedUntil,
        unitsDeducted,
      };
      if (status === 'pending') {
        await existing?.destroy({ transaction });
      } else if (existing) {
        await existing.update({ status, ...values }, { transaction });
      } else {
        await DoseLog.create(
          { userId: req.userId, medicationId: med.id, date, time: String(time), status, ...values },
          { transaction },
        );
      }
      if (quantity !== med.quantity) await med.update({ quantity }, { transaction });
    });
    return med;
  });

  res.json({ medication: StockService.describe(med) });
});

// Historico (ultimos N dias, sem doses pendentes)
scheduleRouter.get('/history', async (req, res) => {
  const clock = clockFrom(req);
  const days = daysParam(req, 14);
  const doses = await schedule.range(req.userId, addDays(clock.today, -(days - 1)), clock.today, clock);
  res.json(doses.filter((d) => d.status !== 'pending' && d.status !== 'snoozed').reverse());
});

// Relatorio de adesao
scheduleRouter.get('/reports/adherence', async (req, res) => {
  const clock = clockFrom(req);
  const days = daysParam(req, 7);
  const doses = await schedule.range(req.userId, addDays(clock.today, -(days - 1)), clock.today, clock);
  res.json(stats.adherence(doses));
});
