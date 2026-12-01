import { useEffect, useMemo, useState } from 'react'
import { CalendarCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Schedule.module.scss'
import DoseRow from '../components/DoseRow'
import { Empty, ErrorState, Loading } from '../components/States'
import { useAsync } from '../hooks/useAsync'
import { useData } from '../context/DataContext'
import { scheduleApi } from '../services/endpoints'
import { addDays, clock, formatDate, weekday } from '../utils/date'

export default function Schedule() {
  const { markDose, todayDoses } = useData()
  const today = clock().today
  const [selected, setSelected] = useState(today)
  const [weekStart, setWeekStart] = useState(addDays(today, -3))
  const { data, loading, error, reload } = useAsync(() => scheduleApi.day(selected), [selected, todayDoses])

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  useEffect(() => { document.title = 'Agenda · MediControl' }, [])

  const isPast = selected < today
  const isFuture = selected > today

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div><h1>Agenda</h1><p>{formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
        <button className={ui.btn} onClick={() => { setSelected(today); setWeekStart(addDays(today, -3)) }}>Ir para hoje</button>
      </div>

      <div className={styles.strip}>
        <button className={ui.iconBtn} onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Semana anterior"><ChevronLeft size={18} /></button>
        <div className={styles.days}>
          {days.map((d) => (
            <button key={d} onClick={() => setSelected(d)} className={`${styles.day} ${d === selected ? styles.on : ''} ${d === today ? styles.today : ''}`}>
              <span>{weekday(d)}</span><strong>{Number(d.slice(8))}</strong>
            </button>
          ))}
        </div>
        <button className={ui.iconBtn} onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Próxima semana"><ChevronRight size={18} /></button>
      </div>

      <section className={ui.card}>
        {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <Empty icon={<CalendarCheck size={26} />} title="Nada agendado para este dia" />
        ) : (
          <div className={styles.list}>
            {isFuture && <p className={styles.note}>Doses futuras só podem ser registradas no dia.</p>}
            {data.map((d) => <DoseRow key={`${d.medicationId}-${d.time}`} dose={d} readOnly={isFuture} onMark={async (dose, s, until) => { await markDose(dose, s, until); void reload() }} />)}
            {isPast && <p className={styles.note}>Doses de dias anteriores sem registro aparecem como esquecidas.</p>}
          </div>
        )}
      </section>
    </div>
  )
}
