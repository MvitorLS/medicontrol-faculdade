import { ScheduledDose } from './ScheduleService';

export interface DayStat {
  date: string;
  taken: number;
  skipped: number;
  missed: number;
}

export interface MedicationStat {
  medicationId: number;
  name: string;
  taken: number;
  total: number;
  rate: number;
}

export interface AdherenceReport {
  total: number;
  taken: number;
  skipped: number;
  missed: number;
  rate: number; // 0..100
  byDay: DayStat[];
  byMedication: MedicationStat[];
}

/**
 * Adesao ao tratamento: so contam doses ja resolvidas (tomadas, puladas)
 * e as esquecidas de dias anteriores. Doses de hoje ainda pendentes ficam de fora.
 */
export class StatsService {
  adherence(doses: ScheduledDose[]): AdherenceReport {
    const counted = doses.filter((d) => d.status !== 'pending' && d.status !== 'snoozed');
    const byDay = new Map<string, DayStat>();
    const byMed = new Map<number, MedicationStat>();

    for (const d of counted) {
      const day = byDay.get(d.date) ?? { date: d.date, taken: 0, skipped: 0, missed: 0 };
      day[d.status as 'taken' | 'skipped' | 'missed'] += 1;
      byDay.set(d.date, day);

      const med = byMed.get(d.medicationId) ?? {
        medicationId: d.medicationId,
        name: d.name,
        taken: 0,
        total: 0,
        rate: 0,
      };
      med.total += 1;
      if (d.status === 'taken') med.taken += 1;
      byMed.set(d.medicationId, med);
    }

    const taken = counted.filter((d) => d.status === 'taken').length;
    const skipped = counted.filter((d) => d.status === 'skipped').length;
    const missed = counted.filter((d) => d.status === 'missed').length;
    const total = counted.length;

    return {
      total,
      taken,
      skipped,
      missed,
      rate: total ? Math.round((taken / total) * 100) : 0,
      byDay: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
      byMedication: [...byMed.values()]
        .map((m) => ({ ...m, rate: m.total ? Math.round((m.taken / m.total) * 100) : 0 }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
}
