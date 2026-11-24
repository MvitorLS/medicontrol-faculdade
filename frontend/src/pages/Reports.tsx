import { useState } from 'react'
import { BarChart3, Printer } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Reports.module.scss'
import StatCard from '../components/StatCard'
import { Empty, ErrorState, Loading } from '../components/States'
import { useAsync } from '../hooks/useAsync'
import { scheduleApi } from '../services/endpoints'
import { formatDate, weekday } from '../utils/date'
import { CheckCircle2, SkipForward, XCircle } from 'lucide-react'

const PERIODS = [7, 14, 30]

function Ring({ value }: { value: number }) {
  const r = 54
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 140 140" className={styles.ring} role="img" aria-label={`Adesão de ${value}%`}>
      <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0f766e" /><stop offset="1" stopColor="#14b8a6" /></linearGradient></defs>
      <circle cx="70" cy="70" r={r} fill="none" style={{ stroke: "var(--primary-50)" }} strokeWidth="14" />
      <circle cx="70" cy="70" r={r} fill="none" stroke="url(#ringGrad)" strokeWidth="14" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 70 70)" />
      <text x="70" y="68" textAnchor="middle" className={styles.ringValue}>{value}%</text>
      <text x="70" y="88" textAnchor="middle" className={styles.ringLabel}>adesão</text>
    </svg>
  )
}

export default function Reports() {
  const [days, setDays] = useState(7)
  const { data, loading, error, reload } = useAsync(() => scheduleApi.adherence(days), [days])
  const maxDay = Math.max(1, ...(data?.byDay ?? []).map((d) => d.taken + d.skipped + d.missed))

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div><h1>Relatórios</h1><p>Como está a sua regularidade no tratamento.</p></div>
        <button className={ui.btn} onClick={() => window.print()}><Printer size={16} /> Imprimir</button>
      </div>

      <div className={ui.tabs}>
        {PERIODS.map((p) => <button key={p} className={days === p ? ui.on : ''} onClick={() => setDays(p)}>Últimos {p} dias</button>)}
      </div>

      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data || data.total === 0 ? (
        <div className={ui.card} style={{ marginTop: 20 }}><Empty icon={<BarChart3 size={26} />} title="Ainda não há dados no período" hint="Marque suas doses na agenda para gerar o relatório." /></div>
      ) : (
        <div className={`${ui.stack} ${styles.body}`}>
          <div className={styles.top}>
            <section className={`${ui.card} ${styles.ringCard}`}>
              <Ring value={data.rate} />
              <p>{data.taken} de {data.total} doses registradas foram tomadas.</p>
            </section>
            <div className={ui.statGroup}>
              <StatCard icon={<CheckCircle2 size={22} />} label="Tomadas" value={data.taken} tone="success" />
              <StatCard icon={<SkipForward size={22} />} label="Puladas" value={data.skipped} tone="warning" />
              <StatCard icon={<XCircle size={22} />} label="Esquecidas" value={data.missed} tone="danger" />
            </div>
          </div>

          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Doses por dia</h2></div>
            <div className={styles.bars} style={{ ['--n' as string]: data.byDay.length }}>
              {data.byDay.map((d) => {
                const total = d.taken + d.skipped + d.missed
                return (
                  <div key={d.date} className={styles.col} title={`${formatDate(d.date)}: ${d.taken} tomadas, ${d.skipped} puladas, ${d.missed} esquecidas`}>
                    <div className={styles.stack} style={{ height: `${(total / maxDay) * 100}%` }}>
                      {d.missed > 0 && <i className={styles.missed} style={{ flex: d.missed }} />}
                      {d.skipped > 0 && <i className={styles.skipped} style={{ flex: d.skipped }} />}
                      {d.taken > 0 && <i className={styles.taken} style={{ flex: d.taken }} />}
                    </div>
                    <span>{data.byDay.length <= 14 ? weekday(d.date) : Number(d.date.slice(8))}</span>
                  </div>
                )
              })}
            </div>
            <div className={styles.legend}><span><i className={styles.taken} />Tomadas</span><span><i className={styles.skipped} />Puladas</span><span><i className={styles.missed} />Esquecidas</span></div>
          </section>

          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Por medicamento</h2></div>
            <ul className={styles.meds}>
              {data.byMedication.map((m) => (
                <li key={m.medicationId}>
                  <div className={styles.medHead}><strong>{m.name}</strong><span>{m.taken}/{m.total} · {m.rate}%</span></div>
                  <div className={styles.track}><div style={{ width: `${m.rate}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
