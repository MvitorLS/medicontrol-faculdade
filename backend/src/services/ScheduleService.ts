import { Op } from 'sequelize';
import { DoseLog, Medication } from '../models';

export type DoseView = 'pending' | 'taken' | 'skipped' | 'missed' | 'snoozed';
export type Period = 'manha' | 'tarde' | 'noite';

/** "Relogio" do cliente: evita problemas de fuso horario no servidor. */
export interface Clock {
  today: string; // YYYY-MM-DD
  now: string; // HH:MM
}

export interface ScheduledDose {
  medicationId: number;
  name: string;
  dosage: string;
  type: string;
  date: string;
  time: string;
  period: Period;
  status: DoseView;
  units: number; // unidades por administracao
  snoozedUntil: string | null; // HH:MM, quando adiada
  overdue: boolean; // pendente/adiada e ja passou do horario (somente hoje)
  takenAt: string | null;
}

export function periodOf(time: string): Period {
  const hour = Number(time.slice(0, 2));
  if (hour < 12) return 'manha';
  if (hour < 18) return 'tarde';
  return 'noite';
}

export function addDays(date: string, amount: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}

export function eachDay(from: string, to: string): string[] {
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

/**
 * Monta a agenda de doses a partir dos medicamentos cadastrados
 * (horarios + periodo de uso) e dos registros de doses ja marcadas.
 */
export class ScheduleService {
  static isActiveOn(med: Medication, date: string): boolean {
    return med.active && med.startDate <= date && (!med.endDate || date <= med.endDate);
  }

  async range(userId: number, from: string, to: string, clock: Clock): Promise<ScheduledDose[]> {
    const [meds, logs] = await Promise.all([
      Medication.findAll({ where: { userId, active: true } }),
      DoseLog.findAll({ where: { userId, date: { [Op.between]: [from, to] } } }),
    ]);

    const logByKey = new Map<string, DoseLog>();
    for (const log of logs) logByKey.set(`${log.medicationId}|${log.date}|${log.time}`, log);

    const doses: ScheduledDose[] = [];
    for (const date of eachDay(from, to)) {
      for (const med of meds) {
        if (!ScheduleService.isActiveOn(med, date)) continue;
        for (const time of med.times) {
          const log = logByKey.get(`${med.id}|${date}|${time}`);
          let status: DoseView;
          if (log && log.status === 'snoozed') status = date < clock.today ? 'missed' : 'snoozed';
          else if (log) status = log.status;
          else status = date < clock.today ? 'missed' : 'pending';
          const dueAt = status === 'snoozed' ? (log?.snoozedUntil ?? time) : time;
          doses.push({
            medicationId: med.id,
            name: med.name,
            dosage: med.dosage,
            type: med.type,
            date,
            time,
            period: periodOf(time),
            status,
            units: med.unitsPerDose,
            snoozedUntil: status === 'snoozed' ? (log?.snoozedUntil ?? null) : null,
            overdue: (status === 'pending' || status === 'snoozed') && date === clock.today && dueAt < clock.now,
            takenAt: log?.takenAt ? log.takenAt.toISOString() : null,
          });
        }
      }
    }
    return doses.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }

  day(userId: number, date: string, clock: Clock) {
    return this.range(userId, date, date, clock);
  }
}
