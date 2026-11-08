import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { medicationApi, scheduleApi } from '../services/endpoints'
import { ApiError } from '../services/ApiClient'
import { clock } from '../utils/date'
import type { Dose, DoseStatus, Medication, MedicationInput } from '../types'
import { useToast } from './ToastContext'

interface DataValue {
  medications: Medication[]
  todayDoses: Dose[]
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  saveMedication: (data: MedicationInput, id?: number) => Promise<void>
  removeMedication: (id: number) => Promise<void>
  restock: (id: number, amount: number) => Promise<void>
  markDose: (dose: Dose, status: DoseStatus, snoozedUntil?: string) => Promise<void>
}

const DataContext = createContext<DataValue | null>(null)

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Algo deu errado.')

export function DataProvider({ children }: { children: ReactNode }) {
  const { notify } = useToast()
  const [medications, setMedications] = useState<Medication[]>([])
  const [todayDoses, setTodayDoses] = useState<Dose[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setError(null)
      const [meds, doses] = await Promise.all([medicationApi.list(), scheduleApi.day(clock().today)])
      setMedications(meds)
      setTodayDoses(doses)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void reload() }, [reload])

  // Recalcula "atrasado" a cada minuto sem depender de novas acoes do usuario.
  useEffect(() => {
    const id = window.setInterval(() => { void scheduleApi.day(clock().today).then(setTodayDoses).catch(() => {}) }, 60_000)
    return () => window.clearInterval(id)
  }, [])

  const saveMedication = useCallback(async (data: MedicationInput, id?: number) => {
    try {
      if (id) await medicationApi.update(id, data)
      else await medicationApi.create(data)
      await reload()
      notify(id ? 'Medicamento atualizado.' : 'Medicamento cadastrado.')
    } catch (e) {
      notify(errMsg(e), 'error')
      throw e
    }
  }, [reload, notify])

  const removeMedication = useCallback(async (id: number) => {
    try {
      await medicationApi.remove(id)
      await reload()
      notify('Medicamento removido.')
    } catch (e) {
      notify(errMsg(e), 'error')
    }
  }, [reload, notify])

  const restock = useCallback(async (id: number, amount: number) => {
    try {
      const med = await medicationApi.restock(id, amount)
      setMedications((list) => list.map((m) => (m.id === id ? med : m)))
      notify(`Estoque reposto (+${amount}).`)
    } catch (e) {
      notify(errMsg(e), 'error')
      throw e
    }
  }, [notify])

  const markDose = useCallback(async (dose: Dose, status: DoseStatus, snoozedUntil?: string) => {
    try {
      const { medication } = await scheduleApi.mark(dose, status, snoozedUntil)
      setMedications((list) => list.map((m) => (m.id === medication.id ? medication : m)))
      setTodayDoses(await scheduleApi.day(clock().today))
      if (status === 'taken') notify(`${dose.name} registrado como tomado.`)
      if (status === 'snoozed') notify(`${dose.name} adiado para ${snoozedUntil}.`, 'info')
    } catch (e) {
      notify(errMsg(e), 'error')
    }
  }, [notify])

  const value = useMemo(
    () => ({ medications, todayDoses, loading, error, reload, saveMedication, removeMedication, restock, markDose }),
    [medications, todayDoses, loading, error, reload, saveMedication, removeMedication, restock, markDose],
  )
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData precisa estar dentro de DataProvider')
  return ctx
}
