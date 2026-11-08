import { useState } from 'react'
import { Printer } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Reports.module.scss'
import SummaryStrip from '../components/SummaryStrip'
import { Empty, ErrorState, Loading } from '../components/States'
import { ICON } from '../components/icons'
import { useAsync } from '../hooks/useAsync'
import { scheduleApi } from '../services/endpoints'
import { formatDate, weekday } from '../utils/date'

const PERIODS = [7, 14, 30]

export default function Reports() {
  const [days, setDays] = useState(7)
  const { data, loading, error, reload } = useAsync(() => scheduleApi.adherence(days), [days])
  const maxDay = Math.max(1, ...(data?.byDay ?? []).map((d) => d.taken + d.skipped + d.missed))

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div><h1>Relatórios</h1><p>Regularidade no uso dos medicamentos.</p></div>
        <button className={ui.btn} onClick={() => window.print()}><Printer {...ICON} />Imprimir</button>
      </div>

      <div className={ui.tabs} role="tablist" aria-label="Período">
        {PERIODS.map((p) => <button key={p} role="tab" aria-selected={days === p} className={days === p ? ui.on : ''} onClick={() => setDays(p)}>{p} dias</button>)}
      </div>

      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data || data.total === 0 ? (
        <div className={`${ui.card} ${styles.gap}`}><Empty title="Ainda não há dados no período" hint="Marque suas doses na agenda para gerar o relatório." /></div>
      ) : (
        <div className={styles.body}>
          <SummaryStrip items={[
            { label: 'Adesão', value: `${data.rate}%`, hint: `${data.taken} de ${data.total} doses` },
            { label: 'Tomadas', value: data.taken },
            { label: 'Não tomadas', value: data.skipped },
            { label: 'Esquecidas', value: data.missed, tone: data.missed ? 'warn' : undefined },
          ]} />

          <section className={styles.section} aria-labelledby="dia-h">
            <h2 id="dia-h">Doses por dia</h2>
            <div className={styles.bars} style={{ ['--n' as string]: data.byDay.length }}>
              {data.byDay.map((d) => {
                const total = d.taken + d.skipped + d.missed
                return (
                  <div key={d.date} className={styles.col} title={`${formatDate(d.date)}: ${d.taken} tomadas, ${d.skipped} não tomadas, ${d.missed} esquecidas`}>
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
            <p className={styles.legend}><span><i className={styles.taken} />Tomadas</span><span><i className={styles.skipped} />Não tomadas</span><span><i className={styles.missed} />Esquecidas</span></p>
          </section>

          <section className={styles.section} aria-labelledby="med-h">
            <h2 id="med-h">Por medicamento</h2>
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead><tr><th>Medicamento</th><th>Tomadas</th><th>Adesão</th></tr></thead>
                <tbody>
                  {data.byMedication.map((m) => (
                    <tr key={m.medicationId}>
                      <td><span className={ui.primaryCell}>{m.name}</span></td>
                      <td className={ui.num}>{m.taken} de {m.total}</td>
                      <td><div className={styles.rate}><div className={styles.track}><div style={{ width: `${m.rate}%` }} /></div><span className={ui.num}>{m.rate}%</span></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
