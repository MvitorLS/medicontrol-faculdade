import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Pill, Plus, Trash2 } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Medications.module.scss'
import Drawer from '../components/Drawer'
import MedicationForm, { TYPE_LABELS } from '../components/MedicationForm'
import StockBar from '../components/StockBar'
import { Empty, ErrorState, Loading } from '../components/States'
import { useData } from '../context/DataContext'
import { isEnded } from '../utils/doses'
import type { Medication } from '../types'

export default function Medications() {
  const { medications, loading, error, reload, saveMedication, removeMedication } = useData()
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').toLowerCase()
  const [editing, setEditing] = useState<Medication | null>(null)
  const [open, setOpen] = useState(false)
  const [toDelete, setToDelete] = useState<Medication | null>(null)

  const list = useMemo(() => medications.filter((m) => m.name.toLowerCase().includes(q)), [medications, q])

  const openNew = () => { setEditing(null); setOpen(true) }
  const openEdit = (m: Medication) => { setEditing(m); setOpen(true) }

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}>
        <div><h1>Meus medicamentos</h1><p>{q ? `Resultados para "${q}"` : 'Cadastre e gerencie seus tratamentos.'}</p></div>
        <button className={`${ui.btn} ${ui.primary}`} onClick={openNew}><Plus size={18} /> Novo medicamento</button>
      </div>

      {list.length === 0 ? (
        <div className={ui.card}>
          <Empty icon={<Pill size={26} />} title={q ? 'Nenhum medicamento encontrado' : 'Você ainda não cadastrou medicamentos'}
            hint={q ? 'Tente outro nome.' : 'Cadastre manualmente ou leia uma receita.'}
            action={!q && <button className={`${ui.btn} ${ui.primary}`} onClick={openNew}>Cadastrar agora</button>} />
        </div>
      ) : (
        <div className={styles.grid}>
          {list.map((m) => (
            <article key={m.id} className={`${ui.card} ${styles.card} ${isEnded(m) ? styles.inactive : ''}`}>
              <header>
                <span className={styles.icon}><Pill size={20} /></span>
                <div><h3>{m.name}</h3><span>{m.dosage} · {TYPE_LABELS[m.type]}</span></div>
                {isEnded(m) && <span className={ui.pill}>Encerrado</span>}
              </header>
              <div className={styles.times}>{m.times.map((t) => <span key={t} className={ui.pill}>{t}</span>)}</div>
              <StockBar med={m} />
              {m.notes && <p className={styles.notes}>{m.notes}</p>}
              <footer>
                <button className={`${ui.btn} ${ui.small}`} onClick={() => openEdit(m)}><Pencil size={14} /> Editar</button>
                <button className={`${ui.iconBtn} ${ui.dangerIcon}`} onClick={() => setToDelete(m)} aria-label={`Remover ${m.name}`}><Trash2 size={16} /></button>
              </footer>
            </article>
          ))}
        </div>
      )}

      <Drawer open={open} title={editing ? 'Editar medicamento' : 'Novo medicamento'} onClose={() => setOpen(false)}>
        <MedicationForm key={editing?.id ?? 'new'} initial={editing} onCancel={() => setOpen(false)} onSubmit={(data) => saveMedication(data, editing?.id)} />
      </Drawer>

      <Drawer open={!!toDelete} variant="modal" title="Remover medicamento?" onClose={() => setToDelete(null)}>
        <p className={styles.confirm}>
          <strong>{toDelete?.name}</strong> e todo o histórico de doses dele serão apagados. Essa ação não pode ser desfeita.
        </p>
        <div className={styles.confirmActions}>
          <button className={ui.btn} onClick={() => setToDelete(null)}>Cancelar</button>
          <button className={`${ui.btn} ${ui.danger}`} onClick={async () => { if (toDelete) await removeMedication(toDelete.id); setToDelete(null) }}>Remover</button>
        </div>
      </Drawer>
    </div>
  )
}
