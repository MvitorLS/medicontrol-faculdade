import { useCallback, useEffect, useRef, useState } from 'react'
import { toHHMM, toISODate } from '../utils/date'
import type { Dose } from '../types'

const ENABLED_KEY = 'medicontrol.reminders'
const SYNC_EVENT = 'medicontrol:reminders'

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
const minutesBetween = (from: string, to: string) => toMin(to) - toMin(from)

export type ReminderPermission = NotificationPermission | 'unsupported'

/**
 * Lembretes com a Notification API do navegador.
 * A cada 30s verifica se algum medicamento pendente chegou no horario.
 */
export function useReminders(doses: Dose[]) {
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [permission, setPermission] = useState<ReminderPermission>(supported ? Notification.permission : 'unsupported')
  const [enabled, setEnabledState] = useState(() => {
    try { return localStorage.getItem(ENABLED_KEY) === '1' } catch { return false }
  })
  const notified = useRef(new Set<string>())
  const dosesRef = useRef(doses)

  useEffect(() => { dosesRef.current = doses }, [doses])

  // Mantem varias instancias do hook (Layout e Configuracoes) sincronizadas.
  useEffect(() => {
    const sync = () => {
      try { setEnabledState(localStorage.getItem(ENABLED_KEY) === '1') } catch { /* ignore */ }
      if (supported) setPermission(Notification.permission)
    }
    window.addEventListener(SYNC_EVENT, sync)
    return () => window.removeEventListener(SYNC_EVENT, sync)
  }, [supported])

  const setEnabled = useCallback(async (value: boolean) => {
    if (value && supported && Notification.permission !== 'granted') {
      const result = await Notification.requestPermission()
      setPermission(result)
      if (result !== 'granted') return false
    }
    setEnabledState(value)
    try { localStorage.setItem(ENABLED_KEY, value ? '1' : '0') } catch { /* ignore */ }
    window.dispatchEvent(new Event(SYNC_EVENT))
    return true
  }, [supported])

  useEffect(() => {
    if (!supported || !enabled || permission !== 'granted') return
    const check = () => {
      const now = new Date()
      const today = toISODate(now)
      const hhmm = toHHMM(now)
      for (const d of dosesRef.current) {
        // dose adiada avisa no novo horário
        const due = d.status === 'snoozed' && d.snoozedUntil ? d.snoozedUntil : d.time
        const key = `${d.date}|${d.medicationId}|${d.time}|${due}`
        const open = d.status === 'pending' || d.status === 'snoozed'
        if (!open || d.date !== today || due > hhmm || minutesBetween(due, hhmm) > 15 || notified.current.has(key)) continue
        notified.current.add(key)
        new Notification(`Hora de tomar ${d.name}`, {
          body: `${d.dosage} · ${due}`,
          tag: key,
        })
      }
    }
    check()
    const id = window.setInterval(check, 30_000)
    return () => window.clearInterval(id)
  }, [supported, enabled, permission])

  return { supported, permission, enabled, setEnabled }
}
