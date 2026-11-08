import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Schedule.module.scss'
import DoseItem from '../components/DoseItem'
import { Empty, ErrorState, Loading } from '../components/States'
import { ICON } from '../components/icons'
import { useAsync } from '../hooks/useAsync'
import { useData } from '../context/DataContext'
import { scheduleApi } from '../services/endpoints'
import { clock, formatDate, parseISODate, toISODate } from '../utils/date'
import { dosesOn } from '../utils/doses'
import type { Period } from '../types'

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const PERIODS: { key: Period; label: string }[] = [{ key: 'manha', label: 'Manhã' }, { key: 'tarde', label: 'Tarde' }, { key: 'noite', label: 'Noite' }]

export default function Schedule() {
  const { medications, markDose, todayDoses } = useData()
  const today = clock().today
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))
  const { data, loading, error, reload } = useAsync(() => scheduleApi.day(selected), [selected, todayDoses])

  // Grade do mes (semanas comecando no domingo).
  const cells = useMemo(() => {
    const [y, m] = month.split('-').map(Number)
    const first = new Date(y, m - 1, 1)
    const total = new Date(y, m, 0).getDate()
    const out: (string | null)[] = Array(first.getDay()).fill(null)
    for (let d = 1; d <= total; d++) out.push(toISODate(new Date(y, m - 1, d)))
    while (out.length % 7) out.push(null)
    return out
  }, [month])

  const shiftMonth = (n: number) => {
    const [y, m] = month.split('-').map(Number)
    setMonth(toISODate(new Date(y, m - 1 + n, 1)).slice(0, 7))
  }
  const monthLabel = parseISODate(`${month}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const isFuture = selected > today

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div><h1>Agenda</h1><p>{formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
        <button className={ui.btn} onClick={() => { setSelected(today); setMonth(today.slice(0, 7)) }}>Hoje</button>
      </div>

      <div className={styles.layout}>
        <section className={styles.calendar} aria-label="Calendário">
          <div className={styles.calHead}>
            <h2>{monthLabel}</h2>
            <div>
              <button className={ui.iconBtn} onClick={() => shiftMonth(-1)} aria-label="Mês anterior"><ChevronLeft {...ICON} /></button>
              <button className={ui.iconBtn} onClick={() => shiftMonth(1)} aria-label="Próximo mês"><ChevronRight {...ICON} /></button>
            </div>
          </div>
          <div className={styles.grid} role="grid">
            {WEEKDAYS.map((w) => <span key={w} className={styles.wd}>{w}</span>)}
            {cells.map((d, i) => d ? (
              <button key={d} onClick={() => setSelected(d)} aria-pressed={d === selected}
                aria-label={`${formatDate(d, { day: 'numeric', month: 'long' })}, ${dosesOn(medications, d)} doses`}
                className={`${styles.day} ${d === selected ? styles.on : ''} ${d === today ? styles.today : ''}`}>
                {Number(d.slice(8))}
                {dosesOn(medications, d) > 0 && <i />}
              </button>
            ) : <span key={`e${i}`} />)}
          </div>
          <p className={styles.legend}><i />Dia com doses programadas</p>
        </section>

        <section aria-label="Doses do dia" className={styles.day_list}>
          {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
            <Empty title="Nenhuma dose neste dia" hint="Não há medicamentos programados para esta data." />
          ) : (
            <>
              {isFuture && <p className={styles.note}>Doses futuras só podem ser registradas no próprio dia.</p>}
              {PERIODS.map(({ key, label }) => {
                const list = data.filter((d) => d.period === key)
                if (!list.length) return null
                return (
                  <div key={key} className={styles.period}>
                    <h3>{label}</h3>
                    <ul>{list.map((d) => <DoseItem key={`${d.medicationId}-${d.time}`} dose={d} readOnly={isFuture} onMark={markDose} />)}</ul>
                  </div>
                )
              })}
              {selected < today && <p className={styles.note}>Doses sem registro em dias anteriores aparecem como esquecidas.</p>}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
