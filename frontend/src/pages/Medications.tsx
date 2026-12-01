import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Medications.module.scss'
import ConfirmDialog from '../components/ConfirmDialog'
import StockMeter from '../components/StockMeter'
import { Empty, ErrorState, Loading } from '../components/States'
import { ICON } from '../components/icons'
import { useData } from '../context/DataContext'
import { clock } from '../utils/date'
import { isEnded, nextTime } from '../utils/doses'
import { TYPE_LABELS } from '../utils/labels'
import type { Medication } from '../types'

const FILTERS = [
  { key: 'todos', label: 'Todos' },
  { key: 'ativos', label: 'Ativos' },
  { key: 'baixo', label: 'Estoque baixo' },
  { key: 'encerrados', label: 'Encerrados' },
] as const
type Filter = (typeof FILTERS)[number]['key']

export default function Medications() {
  const { medications, todayDoses, loading, error, reload, removeMedication } = useData()
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').toLowerCase()
  const [filter, setFilter] = useState<Filter>('todos')
  const [toDelete, setToDelete] = useState<Medication | null>(null)
  const navigate = useNavigate()
  const today = clock().today

  const list = useMemo(() => medications.filter((m) => {
    if (q && !m.name.toLowerCase().includes(q)) return false
    if (filter === 'ativos') return !isEnded(m)
    if (filter === 'baixo') return !isEnded(m) && m.lowStock
    if (filter === 'encerrados') return isEnded(m)
    return true
  }), [medications, q, filter])

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div><h1>Medicamentos</h1><p>{q ? `Resultados para “${params.get('q')}”` : `${medications.length} cadastrado${medications.length === 1 ? '' : 's'}`}</p></div>
        <Link to="/medicamentos/novo" className={`${ui.btn} ${ui.primary}`}><Plus {...ICON} />Cadastrar medicamento</Link>
      </div>

      <div className={styles.toolbar}>
        <div className={ui.tabs} role="tablist" aria-label="Filtro">
          {FILTERS.map((f) => <button key={f.key} role="tab" aria-selected={filter === f.key} className={filter === f.key ? ui.on : ''} onClick={() => setFilter(f.key)}>{f.label}</button>)}
        </div>
      </div>

      {list.length === 0 ? (
        <div className={ui.card}>
          <Empty
            title={medications.length === 0 ? 'Nenhum medicamento cadastrado' : 'Nenhum resultado'}
            hint={medications.length === 0 ? 'Cadastre manualmente ou leia uma receita.' : 'Ajuste o filtro ou a pesquisa.'}
            action={medications.length === 0 ? <Link to="/medicamentos/novo" className={`${ui.btn} ${ui.primary}`}>Cadastrar medicamento</Link> : undefined}
          />
        </div>
      ) : (
        <div className={`${ui.card} ${styles.tableCard}`}>
          <div className={ui.tableWrap}>
            <table className={`${ui.table} ${styles.responsive}`}>
              <thead>
                <tr><th>Medicamento</th><th>Frequência</th><th>Estoque</th><th>Próximo horário</th><th>Status</th><th><span className="sr-only">Ações</span></th></tr>
              </thead>
              <tbody>
                {list.map((m) => (
                  <tr key={m.id} onClick={() => navigate(`/medicamentos/${m.id}`)} className={styles.row}>
                    <td data-label="Medicamento">
                      <Link to={`/medicamentos/${m.id}`} className={ui.primaryCell} onClick={(e) => e.stopPropagation()}>{m.name}</Link>
                      <span className={ui.subCell}>{m.dosage} · {TYPE_LABELS[m.type]}</span>
                    </td>
                    <td data-label="Frequência">{m.timesPerDay}x ao dia<span className={ui.subCell}>{m.times.join(' · ')}</span></td>
                    <td data-label="Estoque"><StockMeter med={m} /></td>
                    <td data-label="Próximo horário" className={ui.num}>{nextTime(m, todayDoses, today) ?? '—'}</td>
                    <td data-label="Status">
                      {isEnded(m, today) ? <span className={ui.pill}>Encerrado</span> : m.lowStock ? <span className={`${ui.pill} ${ui.pillWarn}`}>Estoque baixo</span> : <span className={`${ui.pill} ${ui.pillOk}`}>Em uso</span>}
                    </td>
                    <td className={styles.actions} onClick={(e) => e.stopPropagation()}>
                      <Link to={`/medicamentos/${m.id}`} className={ui.iconBtn} aria-label={`Editar ${m.name}`}><Pencil {...ICON} /></Link>
                      <button className={`${ui.iconBtn} ${ui.dangerIcon}`} onClick={() => setToDelete(m)} aria-label={`Remover ${m.name}`}><Trash2 {...ICON} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Remover medicamento"
        message={`“${toDelete?.name}” e todo o histórico de doses dele serão apagados. Essa ação não pode ser desfeita.`}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => { if (toDelete) await removeMedication(toDelete.id); setToDelete(null) }}
      />
    </div>
  )
}
