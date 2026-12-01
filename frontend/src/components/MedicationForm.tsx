import { useState, type FormEvent } from 'react'
import ui from '../styles/ui.module.scss'
import styles from './MedicationForm.module.scss'
import type { Medication, MedicationInput, MedicationType } from '../types'
import { toISODate } from '../utils/date'

export const TYPE_LABELS: Record<MedicationType, string> = {
  comprimido: 'Comprimido', capsula: 'Cápsula', gotas: 'Gotas', xarope: 'Xarope', injecao: 'Injeção', pomada: 'Pomada', outro: 'Outro',
}

const DEFAULT_TIMES: Record<number, string[]> = {
  1: ['08:00'],
  2: ['08:00', '20:00'],
  3: ['08:00', '14:00', '20:00'],
  4: ['06:00', '12:00', '18:00', '22:00'],
  5: ['06:00', '10:00', '14:00', '18:00', '22:00'],
  6: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
}

interface Props {
  initial?: Medication | null
  onSubmit: (data: MedicationInput) => Promise<void>
  onCancel: () => void
}

export default function MedicationForm({ initial, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [type, setType] = useState<MedicationType>(initial?.type ?? 'comprimido')
  const [dosage, setDosage] = useState(initial?.dosage ?? '')
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 30))
  const [unitsPerDose, setUnitsPerDose] = useState(String(initial?.unitsPerDose ?? 1))
  const [minStock, setMinStock] = useState(String(initial?.minStock ?? 0))
  const [times, setTimes] = useState<string[]>(initial?.times ?? DEFAULT_TIMES[1])
  const [startDate, setStartDate] = useState(initial?.startDate ?? toISODate(new Date()))
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const changeFrequency = (n: number) => setTimes(DEFAULT_TIMES[n])
  const setTime = (i: number, value: string) => setTimes((t) => t.map((x, idx) => (idx === i ? value : x)))

  function validate() {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = 'Informe o nome do medicamento.'
    if (!dosage.trim()) e.dosage = 'Informe a dosagem (ex.: 50mg).'
    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 0) e.quantity = 'Use um número inteiro (0 ou mais).'
    if (!Number.isInteger(Number(unitsPerDose)) || Number(unitsPerDose) < 1) e.unitsPerDose = 'Mínimo de 1 por dose.'
    if (!Number.isInteger(Number(minStock)) || Number(minStock) < 0) e.minStock = 'Use um número inteiro (0 ou mais).'
    if (times.some((t) => !t)) e.times = 'Preencha todos os horários.'
    else if (new Set(times).size !== times.length) e.times = 'Há horários repetidos.'
    if (endDate && endDate < startDate) e.endDate = 'O fim não pode ser antes do início.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!validate()) return
    setSaving(true)
    try {
      await onSubmit({
        name: name.trim(), type, dosage: dosage.trim(),
        quantity: Number(quantity), unitsPerDose: Number(unitsPerDose), minStock: Number(minStock),
        times: [...times].sort(), startDate, endDate: endDate || null, notes: notes.trim() || null,
      })
      onCancel()
    } catch {
      /* o contexto ja mostra o erro em um toast */
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <label className={ui.field}>
        <span>Nome</span>
        <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Losartana" autoFocus />
        {errors.name && <span className={ui.fieldError}>{errors.name}</span>}
      </label>

      <div className={ui.row2}>
        <label className={ui.field}>
          <span>Tipo</span>
          <select className={ui.input} value={type} onChange={(e) => setType(e.target.value as MedicationType)}>
            {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className={ui.field}>
          <span>Dosagem</span>
          <input className={ui.input} value={dosage} onChange={(e) => setDosage(e.target.value)} placeholder="50mg" />
          {errors.dosage && <span className={ui.fieldError}>{errors.dosage}</span>}
        </label>
      </div>

      <div className={ui.row2}>
        <label className={ui.field}>
          <span>Quantidade em estoque</span>
          <input className={ui.input} type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          {errors.quantity && <span className={ui.fieldError}>{errors.quantity}</span>}
        </label>
        <label className={ui.field}>
          <span>Unidades por dose</span>
          <input className={ui.input} type="number" min={1} value={unitsPerDose} onChange={(e) => setUnitsPerDose(e.target.value)} />
          {errors.unitsPerDose && <span className={ui.fieldError}>{errors.unitsPerDose}</span>}
        </label>
      </div>

      <label className={ui.field}>
        <span>Estoque mínimo <small>(0 = avisar quando restarem 3 dias)</small></span>
        <input className={ui.input} type="number" min={0} value={minStock} onChange={(e) => setMinStock(e.target.value)} />
        {errors.minStock && <span className={ui.fieldError}>{errors.minStock}</span>}
      </label>

      <label className={ui.field}>
        <span>Frequência</span>
        <select className={ui.input} value={Math.min(times.length, 6)} onChange={(e) => changeFrequency(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}x ao dia</option>)}
        </select>
      </label>

      <div className={ui.field}>
        <span>Horários <small>(ajuste se precisar)</small></span>
        <div className={styles.times}>
          {times.map((t, i) => (
            <input key={i} className={ui.input} type="time" value={t} onChange={(e) => setTime(i, e.target.value)} aria-label={`Horário ${i + 1}`} />
          ))}
        </div>
        {errors.times && <span className={ui.fieldError}>{errors.times}</span>}
      </div>

      <div className={ui.row2}>
        <label className={ui.field}>
          <span>Início</span>
          <input className={ui.input} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className={ui.field}>
          <span>Fim <small>(opcional)</small></span>
          <input className={ui.input} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          {errors.endDate && <span className={ui.fieldError}>{errors.endDate}</span>}
        </label>
      </div>

      <label className={ui.field}>
        <span>Observações <small>(opcional)</small></span>
        <textarea className={ui.input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: tomar em jejum" />
      </label>

      <div className={styles.actions}>
        <button type="button" className={ui.btn} onClick={onCancel}>Cancelar</button>
        <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={saving}>{saving ? 'Salvando...' : initial ? 'Salvar alterações' : 'Cadastrar'}</button>
      </div>
    </form>
  )
}
