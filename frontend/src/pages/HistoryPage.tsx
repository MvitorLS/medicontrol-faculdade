import { useState } from 'react'
import ui from '../styles/ui.module.scss'
import styles from './HistoryPage.module.scss'
import { Empty, ErrorState, Loading } from '../components/States'
import { useAsync } from '../hooks/useAsync'
import { scheduleApi } from '../services/endpoints'
import { formatDate, weekday } from '../utils/date'
import type { DoseStatus } from '../types'

const FILTERS: { key: 'all' | DoseStatus; label: string }[] = [
  { key: 'all', label: 'Todos' }, { key: 'taken', label: 'Tomadas' }, { key: 'skipped', label: 'Não tomadas' }, { key: 'missed', label: 'Esquecidas' },
]
const PERIODS = [{ days: 7, label: '7 dias' }, { days: 14, label: '14 dias' }, { days: 30, label: '30 dias' }]
const LABEL: Record<string, { text: string; cls: string }> = {
  taken: { text: 'Tomada', cls: ui.pillOk }, skipped: { text: 'Não tomada', cls: '' }, missed: { text: 'Esquecida', cls: ui.pillBad },
}

export default function HistoryPage() {
  const [days, setDays] = useState(7)
  const [filter, setFilter] = useState<'all' | DoseStatus>('all')
  const { data, loading, error, reload } = useAsync(() => scheduleApi.history(days), [days])
  const rows = (data ?? []).filter((d) => filter === 'all' || d.status === filter)

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}><div><h1>Histórico</h1><p>Registro das doses dos últimos dias.</p></div></div>

      <div className={styles.filters}>
        <div className={ui.tabs} role="tablist" aria-label="Situação">
          {FILTERS.map((f) => <button key={f.key} role="tab" aria-selected={filter === f.key} className={filter === f.key ? ui.on : ''} onClick={() => setFilter(f.key)}>{f.label}</button>)}
        </div>
        <div className={ui.tabs} role="tablist" aria-label="Período">
          {PERIODS.map((p) => <button key={p.days} role="tab" aria-selected={days === p.days} className={days === p.days ? ui.on : ''} onClick={() => setDays(p.days)}>{p.label}</button>)}
        </div>
      </div>

      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? (
        <div className={ui.card}><Empty title="Nenhum registro" hint="Altere os filtros ou marque doses na agenda." /></div>
      ) : (
        <div className={`${ui.card} ${styles.card}`}>
          <div className={ui.tableWrap}>
            <table className={`${ui.table} ${styles.responsive}`}>
              <thead><tr><th>Data</th><th>Horário</th><th>Medicamento</th><th>Dosagem</th><th>Situação</th></tr></thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={`${d.date}-${d.medicationId}-${d.time}`}>
                    <td data-label="Data" className={ui.num}>{weekday(d.date)}, {formatDate(d.date)}</td>
                    <td data-label="Horário" className={ui.num}>{d.time}</td>
                    <td data-label="Medicamento"><span className={ui.primaryCell}>{d.name}</span></td>
                    <td data-label="Dosagem">{d.dosage}</td>
                    <td data-label="Situação" className={styles.status}><span className={`${ui.pill} ${LABEL[d.status]?.cls ?? ''}`}>{LABEL[d.status]?.text ?? d.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
