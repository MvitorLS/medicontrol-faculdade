import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Trash2 } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './MedicationEdit.module.scss'
import ConfirmDialog from '../components/ConfirmDialog'
import StockMeter from '../components/StockMeter'
import { ErrorState, Loading } from '../components/States'
import { ICON } from '../components/icons'
import { useData } from '../context/DataContext'
import { clock, toISODate } from '../utils/date'
import { isEnded, nextTime } from '../utils/doses'
import { TYPE_LABELS } from '../utils/labels'
import type { MedicationInput, MedicationType } from '../types'

const DEFAULT_TIMES: Record<number, string[]> = {
  1: ['08:00'],
  2: ['08:00', '20:00'],
  3: ['08:00', '14:00', '20:00'],
  4: ['06:00', '12:00', '18:00', '22:00'],
  5: ['06:00', '10:00', '14:00', '18:00', '22:00'],
  6: ['04:00', '08:00', '12:00', '16:00', '20:00', '00:00'],
}

type Errors = Partial<Record<'name' | 'dosage' | 'times' | 'unitsPerDose' | 'endDate' | 'initialQuantity' | 'quantity' | 'minStock', string>>

export default function MedicationEdit() {
  const { id } = useParams()
  const isNew = id === 'novo'
  const navigate = useNavigate()
  const { medications, todayDoses, loading, error, reload, saveMedication, removeMedication } = useData()
  const editing = useMemo(() => (isNew ? null : medications.find((m) => String(m.id) === id) ?? null), [isNew, medications, id])

  const [name, setName] = useState('')
  const [type, setType] = useState<MedicationType>('comprimido')
  const [dosage, setDosage] = useState('')
  const [notes, setNotes] = useState('')
  const [times, setTimes] = useState<string[]>(DEFAULT_TIMES[1])
  const [unitsPerDose, setUnitsPerDose] = useState('1')
  const [startDate, setStartDate] = useState(toISODate(new Date()))
  const [endDate, setEndDate] = useState('')
  const [initialQuantity, setInitialQuantity] = useState('30')
  const [quantity, setQuantity] = useState('30')
  const [minStock, setMinStock] = useState('6')
  const [minTouched, setMinTouched] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)

  // Carrega os dados do medicamento ao editar.
  useEffect(() => {
    if (!editing) return
    setName(editing.name); setType(editing.type); setDosage(editing.dosage); setNotes(editing.notes ?? '')
    setTimes(editing.times); setUnitsPerDose(String(editing.unitsPerDose)); setStartDate(editing.startDate); setEndDate(editing.endDate ?? '')
    setInitialQuantity(String(editing.initialQuantity)); setQuantity(String(editing.quantity)); setMinStock(String(editing.minStock)); setMinTouched(true)
  }, [editing])

  // No cadastro novo, o alerta sugerido equivale a 3 dias de uso.
  useEffect(() => {
    if (isNew && !minTouched) setMinStock(String(times.length * (Number(unitsPerDose) || 1) * 3))
  }, [isNew, minTouched, times.length, unitsPerDose])

  if (loading) return <Loading />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!isNew && !editing) return <ErrorState message="Medicamento não encontrado." />

  const setFrequency = (n: number) => setTimes(DEFAULT_TIMES[n])
  const setTime = (i: number, v: string) => setTimes((t) => t.map((x, idx) => (idx === i ? v : x)))
  const int = (v: string) => Number.isInteger(Number(v)) && v.trim() !== ''

  function validate(): boolean {
    const e: Errors = {}
    if (!name.trim()) e.name = 'Informe o nome do medicamento.'
    if (!dosage.trim()) e.dosage = 'Informe a dosagem, por exemplo 50mg.'
    if (times.some((t) => !t)) e.times = 'Preencha todos os horários.'
    else if (new Set(times).size !== times.length) e.times = 'Há horários repetidos.'
    if (!int(unitsPerDose) || Number(unitsPerDose) < 1) e.unitsPerDose = 'Use ao menos 1.'
    if (endDate && endDate < startDate) e.endDate = 'O término não pode ser antes do início.'
    if (!int(initialQuantity) || Number(initialQuantity) < 0) e.initialQuantity = 'Use um número inteiro, 0 ou mais.'
    if (!int(quantity) || Number(quantity) < 0) e.quantity = 'Use um número inteiro, 0 ou mais.'
    if (!int(minStock) || Number(minStock) < 0) e.minStock = 'Use um número inteiro, 0 ou mais.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    if (!validate()) return
    setSaving(true)
    const data: MedicationInput = {
      name: name.trim(), type, dosage: dosage.trim(), unitsPerDose: Number(unitsPerDose), times: [...times].sort(),
      startDate, endDate: endDate || null, notes: notes.trim() || null,
      initialQuantity: Number(initialQuantity), quantity: Number(quantity), minStock: Number(minStock),
    }
    try {
      await saveMedication(data, editing?.id)
      navigate('/medicamentos')
    } catch { /* o toast ja mostrou o erro */ } finally { setSaving(false) }
  }

  const err = (k: keyof Errors) => (errors[k] ? <span className={ui.fieldError} role="alert">{errors[k]}</span> : null)

  return (
    <div className={ui.page}>
      <Link to="/medicamentos" className={styles.back}><ChevronLeft {...ICON} />Medicamentos</Link>
      <div className={ui.pageHead}>
        <div><h1>{isNew ? 'Cadastrar medicamento' : name || 'Editar medicamento'}</h1>{!isNew && <p>Detalhes e edição</p>}</div>
        {!isNew && <button type="button" className={`${ui.btn} ${ui.danger}`} onClick={() => setConfirm(true)}><Trash2 {...ICON} />Remover</button>}
      </div>

      <form onSubmit={submit} noValidate className={styles.layout}>
        <div className={styles.form}>
          <fieldset className={styles.group}>
            <legend>Informações básicas</legend>
            <div className={ui.row2}>
              <label className={ui.field}>Nome
                <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} placeholder="Ex.: Losartana" autoFocus={isNew} />
                {err('name')}
              </label>
              <label className={ui.field}>Apresentação
                <select className={ui.input} value={type} onChange={(e) => setType(e.target.value as MedicationType)}>
                  {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
            </div>
            <label className={ui.field}>Dosagem
              <input className={ui.input} value={dosage} onChange={(e) => setDosage(e.target.value)} aria-invalid={!!errors.dosage} placeholder="Ex.: 50mg" />
              {err('dosage')}
            </label>
            <label className={ui.field}>Observações <small>opcional</small>
              <textarea className={ui.input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: tomar em jejum" />
            </label>
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Regime de utilização</legend>
            <div className={ui.row2}>
              <label className={ui.field}>Frequência
                <select className={ui.input} value={Math.min(times.length, 6)} onChange={(e) => setFrequency(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}x ao dia</option>)}
                </select>
              </label>
              <label className={ui.field}>Quantidade por dose
                <input className={ui.input} type="number" min={1} value={unitsPerDose} onChange={(e) => setUnitsPerDose(e.target.value)} aria-invalid={!!errors.unitsPerDose} />
                {err('unitsPerDose')}
              </label>
            </div>
            <div className={ui.field} role="group" aria-label="Horários">
              <span>Horários <small>ajuste cada um se precisar</small></span>
              <div className={styles.times}>
                {times.map((t, i) => <input key={i} className={ui.input} type="time" value={t} onChange={(e) => setTime(i, e.target.value)} aria-label={`Horário ${i + 1}`} aria-invalid={!!errors.times} />)}
              </div>
              {err('times')}
            </div>
            <div className={ui.row2}>
              <label className={ui.field}>Data de início
                <input className={ui.input} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </label>
              <label className={ui.field}>Data de término <small>opcional</small>
                <input className={ui.input} type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} aria-invalid={!!errors.endDate} />
                {err('endDate')}
              </label>
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Controle de estoque</legend>
            <div className={ui.row3}>
              <label className={ui.field}>Quantidade inicial
                <input className={ui.input} type="number" min={0} value={initialQuantity} aria-invalid={!!errors.initialQuantity}
                  onChange={(e) => { setInitialQuantity(e.target.value); if (isNew) setQuantity(e.target.value) }} />
                {err('initialQuantity')}
              </label>
              <label className={ui.field}>Quantidade atual
                <input className={ui.input} type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={!!errors.quantity} />
                {err('quantity')}
              </label>
              <label className={ui.field}>Mínimo para alerta
                <input className={ui.input} type="number" min={0} value={minStock} onChange={(e) => { setMinStock(e.target.value); setMinTouched(true) }} aria-invalid={!!errors.minStock} />
                {err('minStock')}
              </label>
            </div>
            <p className={ui.hint}>O estoque diminui sozinho a cada dose marcada como tomada. O alerta aparece quando a quantidade atual chega ao mínimo.</p>
          </fieldset>

          <div className={styles.footer}>
            <Link to="/medicamentos" className={ui.btn}>Cancelar</Link>
            <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={saving}>{saving ? 'Salvando…' : isNew ? 'Cadastrar' : 'Salvar alterações'}</button>
          </div>
        </div>

        {editing && (
          <aside className={styles.summary} aria-label="Resumo">
            <h2>Resumo</h2>
            <dl>
              <div><dt>Status</dt><dd>{isEnded(editing) ? 'Encerrado' : editing.lowStock ? 'Estoque baixo' : 'Em uso'}</dd></div>
              <div><dt>Próximo horário</dt><dd>{nextTime(editing, todayDoses, clock().today) ?? '—'}</dd></div>
              <div><dt>Estoque</dt><dd><StockMeter med={editing} /></dd></div>
              <div><dt>Duração do estoque</dt><dd>{editing.daysLeft !== null ? `${editing.daysLeft} dia${editing.daysLeft === 1 ? '' : 's'}` : '—'}</dd></div>
            </dl>
          </aside>
        )}
      </form>

      <ConfirmDialog
        open={confirm}
        title="Remover medicamento"
        message={`“${editing?.name}” e todo o histórico de doses dele serão apagados. Essa ação não pode ser desfeita.`}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => { if (editing) await removeMedication(editing.id); navigate('/medicamentos') }}
      />
    </div>
  )
}
