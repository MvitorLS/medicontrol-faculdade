import { useState, type FormEvent } from 'react'
import ui from '../styles/ui.module.scss'
import styles from './Stock.module.scss'
import Drawer from '../components/Drawer'
import StockMeter from '../components/StockMeter'
import { Empty, ErrorState, Loading } from '../components/States'
import { useData } from '../context/DataContext'
import { isEnded } from '../utils/doses'
import type { Medication } from '../types'

export default function Stock() {
  const { medications, loading, error, reload, restock } = useData()
  const [target, setTarget] = useState<Medication | null>(null)
  const [amount, setAmount] = useState('30')
  const [err, setErr] = useState('')

  const sorted = [...medications].filter((m) => !isEnded(m)).sort((a, b) => Number(b.lowStock) - Number(a.lowStock) || (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999))
  const low = sorted.filter((m) => m.lowStock).length

  async function submit(e: FormEvent) {
    e.preventDefault()
    const n = Number(amount)
    if (!Number.isInteger(n) || n < 1 || n > 10000) return setErr('Informe um número inteiro entre 1 e 10000.')
    try { await restock(target!.id, n); setTarget(null) } catch { /* toast */ }
  }

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div><h1>Estoque</h1><p>{low ? `${low} medicamento${low > 1 ? 's' : ''} com estoque baixo.` : 'Nenhum medicamento com estoque baixo.'} Os itens que acabam primeiro aparecem no topo.</p></div>
      </div>

      <div className={`${ui.card} ${styles.card}`}>
        {sorted.length === 0 ? <Empty title="Nenhum medicamento em uso" /> : (
          <div className={ui.tableWrap}>
            <table className={`${ui.table} ${styles.responsive}`}>
              <thead><tr><th>Medicamento</th><th>Consumo diário</th><th>Atual / inicial</th><th>Estoque</th><th>Mínimo</th><th>Situação</th><th><span className="sr-only">Ação</span></th></tr></thead>
              <tbody>
                {sorted.map((m) => (
                  <tr key={m.id}>
                    <td data-label="Medicamento"><span className={ui.primaryCell}>{m.name}</span><span className={ui.subCell}>{m.dosage}</span></td>
                    <td data-label="Consumo diário" className={ui.num}>{m.unitsPerDose * m.timesPerDay} un.</td>
                    <td data-label="Atual / inicial" className={ui.num}>{m.quantity} / {m.initialQuantity}</td>
                    <td data-label="Estoque"><StockMeter med={m} /></td>
                    <td data-label="Mínimo" className={ui.num}>{m.minStock} un.</td>
                    <td data-label="Situação">
                      {m.quantity === 0 ? <span className={`${ui.pill} ${ui.pillBad}`}>Esgotado</span> : m.lowStock ? <span className={`${ui.pill} ${ui.pillWarn}`}>Repor</span> : <span className={`${ui.pill} ${ui.pillOk}`}>Adequado</span>}
                    </td>
                    <td><button className={`${ui.btn} ${ui.small}`} onClick={() => { setTarget(m); setAmount(String(m.initialQuantity || 30)); setErr('') }}>Repor</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Drawer open={!!target} title={`Repor ${target?.name ?? ''}`} onClose={() => setTarget(null)}>
        <form onSubmit={submit} className={styles.form}>
          <label className={ui.field}>Unidades recebidas
            <input className={ui.input} type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus aria-invalid={!!err} />
            {err && <span className={ui.fieldError} role="alert">{err}</span>}
          </label>
          <div className={styles.actions}>
            <button type="button" className={ui.btn} onClick={() => setTarget(null)}>Cancelar</button>
            <button className={`${ui.btn} ${ui.primary}`}>Adicionar ao estoque</button>
          </div>
        </form>
      </Drawer>
    </div>
  )
}
