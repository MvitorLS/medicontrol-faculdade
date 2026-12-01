import { api } from './ApiClient'
import { clock } from '../utils/date'
import type {
  AdherenceReport, Dose, DoseStatus, Medication, MedicationInput, Metric, MetricType, PrescriptionCandidate, User,
} from '../types'

export const authApi = {
  login: (email: string, password: string) => api.post<{ token: string; user: User }>('/auth/login', { email, password }),
  register: (name: string, email: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/register', { name, email, password }),
  me: () => api.get<{ user: User }>('/auth/me'),
}

export const medicationApi = {
  list: () => api.get<Medication[]>('/medications'),
  create: (data: MedicationInput) => api.post<Medication>('/medications', data),
  update: (id: number, data: MedicationInput) => api.put<Medication>(`/medications/${id}`, { ...data, today: clock().today }),
  remove: (id: number) => api.delete(`/medications/${id}`),
  restock: (id: number, amount: number) => api.post<Medication>(`/medications/${id}/restock`, { amount }),
}

export const scheduleApi = {
  day: (date: string) => api.get<Dose[]>('/schedule', { date, ...clock() }),
  mark: (d: Pick<Dose, 'medicationId' | 'date' | 'time'>, status: DoseStatus, snoozedUntil?: string) =>
    api.post<{ medication: Medication }>('/doses', { medicationId: d.medicationId, date: d.date, time: d.time, status, snoozedUntil, today: clock().today }),
  history: (days: number) => api.get<Dose[]>('/history', { days, ...clock() }),
  adherence: (days: number) => api.get<AdherenceReport>('/reports/adherence', { days, ...clock() }),
}

export const metricApi = {
  list: (type?: MetricType, limit = 60) => api.get<Metric[]>('/metrics', { type, limit }),
  create: (data: { type: MetricType; value: number; value2?: number | null; measuredAt: string; note?: string }) =>
    api.post<Metric>('/metrics', data),
  remove: (id: number) => api.delete(`/metrics/${id}`),
}

export const prescriptionApi = {
  scan: (file: File) => api.upload<{ text: string; candidates: PrescriptionCandidate[] }>('/prescriptions/scan', file),
}
