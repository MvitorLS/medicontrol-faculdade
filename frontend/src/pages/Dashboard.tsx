import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Dashboard.module.scss'
import SummaryStrip from '../components/SummaryStrip'
import DoseItem from '../components/DoseItem'
import StockMeter from '../components/StockMeter'
import { Empty, ErrorState, Loading } from '../components/States'
import { ICON } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useAlerts } from '../hooks/useAlerts'
import { clock, formatDate, greeting } from '../utils/date'
import { isEnded, nextTime } from '../utils/doses'
import type { Period } from '../types'

const PERIODS: { key: Period; label: string }[] = [
  { key: 'manha', label: 'Manhã' },
  { key: 'tarde', label: 'Tarde' },
  { key: 'noite', label: 'Noite' },
]

export default function Dashboard() {
  const { user } = useAuth()
  const { medications, todayDoses, loading, error, reload, markDose } = useData()
  const alerts = useAlerts()
  const navigate = useNavigate()
  const today = clock().today

  const active = useMemo(() => medications.filter((m) => !isEnded(m)), [medications])
  const registered = todayDoses.filter((d) => d.status === 'taken' || d.status === 'skipped').length
  const stockAlerts = alerts.filter((a) => a.kind === 'stock').length

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const isDemo = user?.email === 'demo@medicontrol.com'

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div>
          <h1>Visão geral</h1>
          <p>{greeting()}, {user?.name.split(' ')[0]}. {formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}.</p>
        </div>
        <Link to="/medicamentos/novo" className={`${ui.btn} ${ui.primary}`}><Plus {...ICON} />Cadastrar medicamento</Link>
      </div>

      {isDemo && <p className={styles.demo}>Conta de demonstração: os dados abaixo são fictícios.</p>}

      <SummaryStrip items={[
        { label: 'Medicamentos ativos', value: active.length },
        { label: 'Doses para hoje', value: todayDoses.length },
        { label: 'Doses registradas', value: `${registered}/${todayDoses.length}`, hint: 'tomadas ou não tomadas' },
        { label: 'Alertas de estoque', value: stockAlerts, tone: stockAlerts ? 'bad' : undefined },
      ]} />

      <div className={styles.layout}>
        <section className={styles.main} aria-labelledby="agenda-h">
          <div className={ui.cardTitle}>
            <h2 id="agenda-h">Agenda de hoje</h2>
            <Link to="/agenda" className={ui.link}>Abrir agenda</Link>
          </div>
          {todayDoses.length === 0 ? (
            <Empty title="Nenhuma dose para hoje" hint="Cadastre um medicamento para montar a agenda." action={<Link to="/medicamentos/novo" className={ui.btn}>Cadastrar medicamento</Link>} />
          ) : (
            PERIODS.map(({ key, label }) => {
              const list = todayDoses.filter((d) => d.period === key)
              if (!list.length) return null
              const done = list.filter((d) => d.status === 'taken' || d.status === 'skipped').length
              return (
                <div key={key} className={styles.period}>
                  <h3>{label}<span>{done} de {list.length}</span></h3>
                  <ul>{list.map((d) => <DoseItem key={`${d.medicationId}-${d.time}`} dose={d} onMark={markDose} />)}</ul>
                </div>
              )
            })
          )}
        </section>

        <section className={styles.side} aria-labelledby="alertas-h">
          <h2 id="alertas-h" className={styles.sideTitle}>Alertas</h2>
          {alerts.length === 0 ? <p className={styles.none}>Nenhum alerta no momento.</p> : (
            <ul className={styles.alerts}>
              {alerts.map((a) => (
                <li key={a.id}>
                  <Link to={a.to}>
                    <span className={`${styles.dot} ${a.tone === 'bad' ? styles.bad : styles.warn}`} />
                    <span><strong>{a.title}</strong><small>{a.detail}</small></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={styles.meds} aria-labelledby="ativos-h">
        <div className={ui.cardTitle}>
          <h2 id="ativos-h">Medicamentos ativos</h2>
          <Link to="/medicamentos" className={ui.link}>Ver todos</Link>
        </div>
        {active.length === 0 ? <Empty title="Nenhum medicamento ativo" /> : (
          <div className={ui.tableWrap}>
            <table className={ui.table}>
              <thead><tr><th>Medicamento</th><th>Frequência</th><th>Estoque</th><th>Próximo horário</th><th><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>
                {active.map((m) => (
                  <tr key={m.id} className={styles.clickable} onClick={() => navigate(`/medicamentos/${m.id}`)}>
                    <td><span className={ui.primaryCell}>{m.name}</span><span className={ui.subCell}>{m.dosage}</span></td>
                    <td>{m.timesPerDay}x ao dia</td>
                    <td><StockMeter med={m} /></td>
                    <td className={ui.num}>{nextTime(m, todayDoses, today) ?? '—'}</td>
                    <td><Link to={`/medicamentos/${m.id}`} className={ui.link} onClick={(e) => e.stopPropagation()}>Detalhes</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
