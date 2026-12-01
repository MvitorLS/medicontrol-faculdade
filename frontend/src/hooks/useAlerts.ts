import { useMemo } from 'react'
import { useData } from '../context/DataContext'
import { ENDING_SOON_DAYS, daysToEnd, isEnded } from '../utils/doses'
import { clock } from '../utils/date'

export interface Alert {
  id: string
  kind: 'stock' | 'ending' | 'dose'
  tone: 'bad' | 'warn'
  title: string
  detail: string
  to: string
}

/** Alertas compactos: estoque baixo, fim de tratamento e doses pendentes. */
export function useAlerts(): Alert[] {
  const { medications, todayDoses } = useData()
  return useMemo(() => {
    const today = clock().today
    const list: Alert[] = []
    for (const d of todayDoses.filter((x) => x.overdue)) {
      list.push({
        id: `dose-${d.medicationId}-${d.time}`, kind: 'dose', tone: 'warn', to: '/agenda',
        title: `${d.name} ${d.snoozedUntil ? `(adiada para ${d.snoozedUntil})` : d.time}`, detail: 'Dose pendente',
      })
    }
    for (const m of medications.filter((x) => !isEnded(x, today) && x.lowStock)) {
      list.push({
        id: `stock-${m.id}`, kind: 'stock', tone: 'bad', to: '/estoque',
        title: m.name, detail: `Estoque baixo: ${m.quantity} un. (mínimo ${m.minStock})`,
      })
    }
    for (const m of medications) {
      const left = daysToEnd(m, today)
      if (left !== null && left <= ENDING_SOON_DAYS) {
        list.push({
          id: `end-${m.id}`, kind: 'ending', tone: 'warn', to: `/medicamentos/${m.id}`,
          title: m.name, detail: left === 0 ? 'Tratamento termina hoje' : `Tratamento termina em ${left} dia${left === 1 ? '' : 's'}`,
        })
      }
    }
    return list
  }, [medications, todayDoses])
}
