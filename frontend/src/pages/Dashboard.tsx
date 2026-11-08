import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Pill, CheckCircle2, TrendingUp, PackageX, BellRing, Sunrise, Sun, Moon, CalendarCheck, ArrowRight } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Dashboard.module.scss'
import StatCard from '../components/StatCard'
import DoseRow from '../components/DoseRow'
import StockBar from '../components/StockBar'
import { Empty, ErrorState, Loading } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useAsync } from '../hooks/useAsync'
import { scheduleApi } from '../services/endpoints'
import { formatDate, greeting, toHHMM } from '../utils/date'
import type { Dose, Period } from '../types'

const PERIODS: { key: Period; label: string; icon: typeof Sun }[] = [
  { key: 'manha', label: 'Manhã', icon: Sunrise },
  { key: 'tarde', label: 'Tarde', icon: Sun },
  { key: 'noite', label: 'Noite', icon: Moon },
]

const STATUS_LABEL = { taken: 'Tomado', skipped: 'Pulado', missed: 'Esquecido', pending: 'Pendente' } as const

export default function Dashboard() {
  const { user } = useAuth()
  const { medications, todayDoses, loading, error, reload, markDose } = useData()
  const report = useAsync(() => scheduleApi.adherence(7), [todayDoses])
  const recent = useAsync(() => scheduleApi.history(3), [todayDoses])

  const active = medications.filter((m) => m.active)
  const lowStock = active.filter((m) => m.lowStock)
  const taken = todayDoses.filter((d) => d.status === 'taken').length
  const nextDose: Dose | undefined = useMemo(() => {
    const pending = todayDoses.filter((d) => d.status === 'pending')
    return pending.find((d) => d.overdue) ?? pending.find((d) => d.time >= toHHMM(new Date())) ?? pending[0]
  }, [todayDoses])

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div>
          <h1>{greeting()}, {user?.name.split(' ')[0]} 👋</h1>
          <p>{formatDate(new Date().toISOString().slice(0, 10), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
      </div>

      <div className={styles.layout}>
        <div className={ui.stack}>
          <div className={styles.stats}>
            <StatCard icon={<Pill size={22} />} label="Medicamentos ativos" value={active.length} />
            <StatCard icon={<CheckCircle2 size={22} />} label="Doses de hoje" value={`${taken}/${todayDoses.length}`} tone="success" hint="tomadas" />
            <StatCard icon={<TrendingUp size={22} />} label="Adesão (7 dias)" value={report.data ? `${report.data.rate}%` : '—'} tone="primary" />
            <StatCard icon={<PackageX size={22} />} label="Estoque baixo" value={lowStock.length} tone={lowStock.length ? 'danger' : 'warning'} hint={lowStock.length ? 'repor em breve' : 'tudo certo'} />
          </div>

          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Agenda de hoje</h2><Link to="/agenda" className={ui.link}>Ver agenda</Link></div>
            {todayDoses.length === 0 ? (
              <Empty icon={<CalendarCheck size={26} />} title="Nenhuma dose para hoje" hint="Cadastre um medicamento para montar sua agenda."
                action={<Link to="/medicamentos" className={`${ui.btn} ${ui.primary}`}>Cadastrar medicamento</Link>} />
            ) : (
              <div className={styles.periods}>
                {PERIODS.map(({ key, label, icon: Icon }) => {
                  const list = todayDoses.filter((d) => d.period === key)
                  if (!list.length) return null
                  return (
                    <div key={key}>
                      <h3 className={styles.period}><Icon size={16} />{label}</h3>
                      <div className={styles.doses}>
                        {list.map((d) => <DoseRow key={`${d.medicationId}-${d.time}`} dose={d} onMark={markDose} />)}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Medicamentos ativos</h2><Link to="/estoque" className={ui.link}>Ver estoque</Link></div>
            {active.length === 0 ? <Empty icon={<Pill size={26} />} title="Nenhum medicamento ainda" /> : (
              <ul className={styles.meds}>
                {active.map((m) => (
                  <li key={m.id}>
                    <span className={styles.medIcon}><Pill size={18} /></span>
                    <div className={styles.medInfo}><strong>{m.name}</strong><span>{m.dosage} · {m.timesPerDay}x ao dia</span></div>
                    <StockBar med={m} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className={ui.stack}>
          <div className={styles.reminder}>
            <span className={styles.reminderTag}><BellRing size={14} /> Próximo lembrete</span>
            {nextDose ? (
              <>
                <div className={styles.reminderTime}>{nextDose.time}</div>
                <strong>{nextDose.name}</strong>
                <span>{nextDose.dosage}{nextDose.overdue ? ' · atrasado' : ''}</span>
                <button onClick={() => markDose(nextDose, 'taken')}>Marcar como tomado</button>
              </>
            ) : (
              <>
                <strong className={styles.allDone}>{todayDoses.length ? 'Tudo em dia por hoje! 🎉' : 'Sem doses hoje'}</strong>
                <span>{todayDoses.length ? 'Você registrou todas as doses.' : 'Aproveite o dia.'}</span>
              </>
            )}
          </div>

          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Alertas de estoque</h2></div>
            {lowStock.length === 0 ? <p className={styles.muted}>Nenhum medicamento acabando.</p> : (
              <ul className={styles.alerts}>
                {lowStock.map((m) => (
                  <li key={m.id}><PackageX size={16} /><div><strong>{m.name}</strong><span>{m.quantity} un. · {m.daysLeft} dia(s) restantes</span></div></li>
                ))}
              </ul>
            )}
          </section>

          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Histórico recente</h2><Link to="/historico" className={ui.link}>Ver tudo <ArrowRight size={12} /></Link></div>
            {recent.loading ? <Loading /> : !recent.data?.length ? <p className={styles.muted}>Sem registros nos últimos dias.</p> : (
              <ul className={styles.history}>
                {recent.data.slice(0, 6).map((d) => (
                  <li key={`${d.date}-${d.medicationId}-${d.time}`}>
                    <div><strong>{d.name}</strong><span>{formatDate(d.date)} · {d.time}</span></div>
                    <em className={`${ui.pill} ${d.status === 'taken' ? ui.pillOk : d.status === 'missed' ? ui.pillBad : ''}`}>{STATUS_LABEL[d.status]}</em>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
