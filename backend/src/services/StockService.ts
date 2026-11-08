import { Medication } from '../models';

/** Padrao de alerta: 3 dias de uso. */
export const DEFAULT_MIN_STOCK_DAYS = 3;

export interface MedicationView {
  id: number;
  name: string;
  type: string;
  dosage: string;
  quantity: number;
  initialQuantity: number;
  minStock: number;
  unitsPerDose: number;
  times: string[];
  startDate: string;
  endDate: string | null;
  notes: string | null;
  active: boolean;
  timesPerDay: number;
  daysLeft: number | null;
  lowStock: boolean;
}

/** Regras de estoque: quantos dias o que sobrou ainda dura. */
export class StockService {
  static dailyUnits(med: Pick<Medication, 'times' | 'unitsPerDose'>): number {
    return med.times.length * med.unitsPerDose;
  }

  static describe(med: Medication): MedicationView {
    const daily = StockService.dailyUnits(med);
    const daysLeft = daily > 0 ? Math.floor(med.quantity / daily) : null;
    return {
      id: med.id,
      name: med.name,
      type: med.type,
      dosage: med.dosage,
      quantity: med.quantity,
      initialQuantity: med.initialQuantity,
      minStock: med.minStock,
      unitsPerDose: med.unitsPerDose,
      times: med.times,
      startDate: med.startDate,
      endDate: med.endDate,
      notes: med.notes,
      active: med.active,
      timesPerDay: med.times.length,
      daysLeft,
      lowStock: med.quantity <= med.minStock,
    };
  }
}
