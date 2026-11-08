import { useState } from 'react'
import { History } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './HistoryPage.module.scss'
import { Empty, ErrorState, Loading } from '../components/States'
import { useAsync } from '../hooks/useAsync'
import { scheduleApi } from '../services/endpoints'
import { formatDate, weekday } from '../utils/date'
import type { Dose, DoseStatus } from '../types'

const FILTERS: { key: 'all' | DoseStatus; label: string }[] = [
  { key: 'all', label: 'Todos' }, { key: 'taken', label: 'Tomados' }, { key: 'skipped', label: 'Pulados' }, { key: 'missed', label: 'Esquecidos' },
]
const PERIODS = [{ days: 7, label: '7 dias' }, { days: 14, label: '14 dias' }, { days: 30, label: '30 dias' }]
const LABEL = { taken: 'Tomado', skipped: 'Pulado', missed: 'Esquecido', pending: 'Pendente' } as const

export default function HistoryPage() {
  const [days, setDays] = useState(7)
  const [filter, setFilter] = useState<'all' | DoseStatus>('all')
  const { data, loading, error, reload } = useAsync(() => scheduleApi.history(days), [days])

  const rows = (data ?? []).filter((d) => filter === 'all' || d.status === filter)
  const grouped = rows.reduce<Record<string, Dose[]>>((acc, d) => { (acc[d.date] ??= []).push(d); return acc }, {})

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}><div><h1>Histórico</h1><p>Tudo o que você já tomou, pulou ou esqueceu.</p></div></div>

      <div className={styles.filters}>
        <div className={ui.tabs}>
          {FILTERS.map((f) => <button key={f.key} className={filter === f.key ? ui.on : ''} onClick={() => setFilter(f.key)}>{f.label}</button>)}
        </div>
        <div className={ui.tabs}>
          {PERIODS.map((p) => <button key={p.days} className={days === p.days ? ui.on : ''} onClick={() => setDays(p.days)}>{p.label}</button>)}
        </div>
      </div>

      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? (
        <div className={ui.card}><Empty icon={<History size={26} />} title="Nenhum registro encontrado" hint="Altere os filtros ou marque suas doses na agenda." /></div>
      ) : (
        <div className={ui.stack}>
          {Object.entries(grouped).map(([date, list]) => (
            <section key={date} className={ui.card}>
              <h3 className={styles.day}>{weekday(date, 'long')}, {formatDate(date, { day: '2-digit', month: 'long' })}</h3>
              <ul className={styles.list}>
                {list.map((d) => (
                  <li key={`${d.medicationId}-${d.time}`}>
                    <span className={styles.time}>{d.time}</span>
                    <div><strong>{d.name}</strong><span>{d.dosage}</span></div>
                    <em className={`${ui.pill} ${d.status === 'taken' ? ui.pillOk : d.status === 'missed' ? ui.pillBad : ''}`}>{LABEL[d.status]}</em>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
