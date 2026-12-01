import { addDays, clock, toHHMM } from './date'
import type { Dose, Medication } from '../types'

export function isActiveOn(m: Medication, date: string): boolean {
  return m.active && m.startDate <= date && (!m.endDate || date <= m.endDate)
}

/** Tratamento encerrado: desativado ou com a data final no passado. */
export function isEnded(m: Medication, today = clock().today): boolean {
  return !m.active || (!!m.endDate && m.endDate < today)
}

/** Quantas doses o medicamento tem no dia (para o calendario). */
export function dosesOn(meds: Medication[], date: string): number {
  return meds.filter((m) => isActiveOn(m, date)).reduce((n, m) => n + m.times.length, 0)
}

/** Proximo horario de um medicamento: hoje (ainda aberto) ou o primeiro de amanha. */
export function nextTime(med: Medication, todayDoses: Dose[], today: string): string | null {
  if (!med.active) return null
  const open = todayDoses
    .filter((d) => d.medicationId === med.id && (d.status === 'pending' || d.status === 'snoozed'))
    .map((d) => (d.status === 'snoozed' && d.snoozedUntil ? d.snoozedUntil : d.time))
    .sort()
  const now = toHHMM(new Date())
  const upcoming = open.find((t) => t >= now) ?? open[0]
  if (upcoming) return upcoming
  const tomorrow = addDays(today, 1)
  if (isActiveOn(med, tomorrow)) return `amanhã ${[...med.times].sort()[0]}`
  return null
}

/** Dias ate o fim do tratamento (null se sem data final ou ja encerrado). */
export function daysToEnd(med: Medication, today: string): number | null {
  if (!med.endDate || !med.active) return null
  const ms = new Date(med.endDate + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()
  const days = Math.round(ms / 86_400_000)
  return days >= 0 ? days : null
}

export const ENDING_SOON_DAYS = 7

export function addMinutes(hhmm: string, minutes: number): string {
  // não passa de 23:59: a dose adiada continua no mesmo dia
  const total = Math.min(Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + minutes, 1439)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const UNIT: Record<string, [string, string]> = {
  comprimido: ['comprimido', 'comprimidos'],
  capsula: ['cápsula', 'cápsulas'],
  gotas: ['gota', 'gotas'],
  xarope: ['medida', 'medidas'],
  injecao: ['aplicação', 'aplicações'],
  pomada: ['aplicação', 'aplicações'],
  outro: ['unidade', 'unidades'],
}

export function unitLabel(type: string, n: number): string {
  const [one, many] = UNIT[type] ?? UNIT.outro
  return `${n} ${n === 1 ? one : many}`
}
