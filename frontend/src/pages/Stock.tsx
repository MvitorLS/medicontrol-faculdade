import { useState, type FormEvent } from 'react'
import { Boxes, PackagePlus } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Stock.module.scss'
import Drawer from '../components/Drawer'
import StockBar from '../components/StockBar'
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

  async function submit(e: FormEvent) {
    e.preventDefault()
    const n = Number(amount)
    if (!Number.isInteger(n) || n < 1 || n > 10000) return setErr('Informe um número inteiro entre 1 e 10000.')
    try {
      await restock(target!.id, n)
      setTarget(null)
    } catch { /* toast */ }
  }

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}><div><h1>Estoque</h1><p>Ordenado pelo que acaba primeiro. O estoque diminui sozinho a cada dose tomada.</p></div></div>
      <section className={ui.card}>
        {sorted.length === 0 ? <Empty icon={<Boxes size={26} />} title="Sem medicamentos em uso" /> : (
          <table className={styles.table}>
            <thead><tr><th>Medicamento</th><th>Uso diário</th><th>Estoque</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {sorted.map((m) => (
                <tr key={m.id}>
                  <td data-label="Medicamento"><strong>{m.name}</strong><small>{m.dosage}</small></td>
                  <td data-label="Uso diário">{m.unitsPerDose * m.timesPerDay} un.</td>
                  <td data-label="Estoque"><StockBar med={m} /></td>
                  <td data-label="Situação">
                    {m.quantity === 0 ? <span className={`${ui.pill} ${ui.pillBad}`}>Acabou</span>
                      : m.lowStock ? <span className={`${ui.pill} ${ui.pillWarn}`}>Repor logo</span>
                      : <span className={`${ui.pill} ${ui.pillOk}`}>Ok</span>}
                  </td>
                  <td><button className={`${ui.btn} ${ui.small}`} onClick={() => { setTarget(m); setAmount('30'); setErr('') }}><PackagePlus size={15} /> Repor</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Drawer open={!!target} variant="modal" title={`Repor ${target?.name ?? ''}`} onClose={() => setTarget(null)}>
        <form onSubmit={submit} className={styles.form}>
          <label className={ui.field}><span>Quantas unidades chegaram?</span>
            <input className={ui.input} type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
            {err && <span className={ui.fieldError}>{err}</span>}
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
