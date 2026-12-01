import { clock } from './date'
import type { Dose, DoseStatus, Medication } from '../types'

export const STATUS_LABELS: Record<DoseStatus, string> = {
  taken: 'Tomado', skipped: 'Pulado', missed: 'Esquecido', pending: 'Pendente', snoozed: 'Adiado',
}

/** Dose ainda sem registro final: pendente ou adiada. */
export function isOpen(dose: Dose): boolean {
  return dose.status === 'pending' || dose.status === 'snoozed'
}

/** Horário em que a dose deve ser tomada (o novo, se foi adiada). */
export function dueTime(dose: Dose): string {
  return dose.status === 'snoozed' && dose.snoozedUntil ? dose.snoozedUntil : dose.time
}

/** Tratamento encerrado: desativado ou com a data final no passado. */
export function isEnded(m: Medication, today = clock().today): boolean {
  return !m.active || (!!m.endDate && m.endDate < today)
}

export function addMinutes(hhmm: string, minutes: number): string {
  // não passa de 23:59: a dose adiada continua no mesmo dia
  const total = Math.min(Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + minutes, 1439)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
