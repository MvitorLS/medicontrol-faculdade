export type MedicationType = 'comprimido' | 'capsula' | 'gotas' | 'xarope' | 'injecao' | 'pomada' | 'outro'
export type DoseStatus = 'pending' | 'taken' | 'skipped' | 'missed' | 'snoozed'
export type Period = 'manha' | 'tarde' | 'noite'
export type MetricType = 'pressao' | 'glicemia' | 'frequencia' | 'peso'

export interface User {
  id: number
  name: string
  email: string
}

export interface Medication {
  id: number
  name: string
  type: MedicationType
  dosage: string
  quantity: number
  initialQuantity: number
  minStock: number
  unitsPerDose: number
  times: string[]
  startDate: string
  endDate: string | null
  notes: string | null
  active: boolean
  timesPerDay: number
  daysLeft: number | null
  lowStock: boolean
}

export type MedicationInput = Pick<
  Medication,
  'name' | 'type' | 'dosage' | 'quantity' | 'initialQuantity' | 'minStock' | 'unitsPerDose' | 'times' | 'startDate' | 'endDate' | 'notes'
>

export interface Dose {
  medicationId: number
  name: string
  dosage: string
  type: MedicationType
  date: string
  time: string
  period: Period
  units: number
  snoozedUntil: string | null
  status: DoseStatus
  overdue: boolean
  takenAt: string | null
}

export interface Metric {
  id: number
  type: MetricType
  value: number
  value2: number | null
  measuredAt: string
  note: string | null
}

export interface DayStat { date: string; taken: number; skipped: number; missed: number }
export interface MedicationStat { medicationId: number; name: string; taken: number; total: number; rate: number }
export interface AdherenceReport {
  total: number
  taken: number
  skipped: number
  missed: number
  rate: number
  byDay: DayStat[]
  byMedication: MedicationStat[]
}

export interface PrescriptionCandidate {
  name: string
  dosage: string
  type: MedicationType
  timesPerDay: number
  times: string[]
  durationDays: number | null
  instruction: string
  rawLine: string
}
