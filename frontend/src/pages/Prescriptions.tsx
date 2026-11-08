import { useRef, useState, type DragEvent } from 'react'
import { CheckCheck, FileText, Loader2, ScanLine, Trash2, UploadCloud } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Prescriptions.module.scss'
import { TYPE_LABELS } from '../utils/labels'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { ApiError } from '../services/ApiClient'
import { prescriptionApi } from '../services/endpoints'
import { addDays, toISODate } from '../utils/date'
import type { MedicationType, PrescriptionCandidate } from '../types'

interface Row extends PrescriptionCandidate { selected: boolean }

const ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf'
const MAX = 10 * 1024 * 1024

export default function Prescriptions() {
  const { saveMedication } = useData()
  const { notify } = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [saving, setSaving] = useState(false)

  function pick(f: File | undefined) {
    if (!f) return
    setError(''); setRows(null); setText('')
    if (!ACCEPT.split(',').includes(f.type)) return setError('Envie uma imagem (PNG, JPG, WEBP) ou um PDF.')
    if (f.size > MAX) return setError('O arquivo deve ter até 10 MB.')
    setFile(f)
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return f.type.startsWith('image/') ? URL.createObjectURL(f) : null })
  }

  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]) }

  async function scan() {
    if (!file) return
    setBusy(true); setError('')
    try {
      const r = await prescriptionApi.scan(file)
      setText(r.text)
      setRows(r.candidates.map((c) => ({ ...c, selected: true })))
      if (!r.candidates.length) setError('Não identifiquei medicamentos nessa receita. Tente uma foto mais nítida ou cadastre manualmente.')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Falha ao ler a receita.')
    } finally {
      setBusy(false)
    }
  }

  const update = (i: number, patch: Partial<Row>) => setRows((r) => r!.map((x, idx) => (idx === i ? { ...x, ...patch } : x)))

  async function registerSelected() {
    const chosen = rows!.filter((r) => r.selected)
    if (!chosen.length) return setError('Selecione ao menos um medicamento.')
    if (chosen.some((r) => !r.name.trim() || !r.dosage.trim())) return setError('Preencha nome e dosagem dos itens selecionados.')
    setSaving(true); setError('')
    const start = toISODate(new Date())
    let ok = 0
    for (const r of chosen) {
      const qty = r.durationDays ? r.durationDays * r.timesPerDay : 30
      try {
        await saveMedication({
          name: r.name.trim(), type: r.type, dosage: r.dosage.trim(), quantity: qty, initialQuantity: qty, minStock: r.times.length * 3,
          unitsPerDose: 1, times: r.times, startDate: start, endDate: r.durationDays ? addDays(start, r.durationDays - 1) : null, notes: r.instruction || null,
        })
        ok++
      } catch { /* toast ja exibido */ }
    }
    setSaving(false)
    if (ok) { notify(`${ok} medicamento(s) cadastrado(s) a partir da receita.`); setRows(null); setFile(null); setPreview(null); setText('') }
  }

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}><div><h1>Ler receita</h1><p>Envie a foto ou o PDF e o MediControl sugere os medicamentos. Você revisa antes de salvar.</p></div></div>

      <div className={styles.layout}>
        <section className={ui.card}>
          <div className={`${styles.drop} ${drag ? styles.over : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
            onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}>
            <UploadCloud size={24} strokeWidth={1.75} />
            <strong>Arraste a receita aqui ou clique para escolher</strong>
            <span>PNG, JPG, WEBP ou PDF · até 10 MB</span>
            <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          </div>

          {file && (
            <div className={styles.file}>
              {preview ? <img src={preview} alt="Prévia da receita" /> : <FileText size={24} strokeWidth={1.75} />}
              <div><strong>{file.name}</strong><span>{(file.size / 1024).toFixed(0)} KB</span></div>
              <button className={`${ui.btn} ${ui.primary}`} onClick={scan} disabled={busy}>
                {busy ? <><Loader2 size={16} strokeWidth={1.75} className={styles.spin} /> Lendo...</> : <><ScanLine size={16} strokeWidth={1.75} /> Ler receita</>}
              </button>
            </div>
          )}
          {busy && <p className={styles.hint}>A leitura por OCR pode levar alguns segundos na primeira vez.</p>}
          {error && <div className={styles.error} role="alert">{error}</div>}
        </section>

        {rows && rows.length > 0 && (
          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Medicamentos encontrados</h2><span className={ui.muted}>Revise e ajuste antes de salvar</span></div>
            <ul className={styles.rows}>
              {rows.map((r, i) => (
                <li key={i} className={r.selected ? '' : styles.off}>
                  <input type="checkbox" checked={r.selected} onChange={(e) => update(i, { selected: e.target.checked })} aria-label={`Incluir ${r.name}`} />
                  <div className={styles.fields}>
                    <input className={ui.input} value={r.name} onChange={(e) => update(i, { name: e.target.value })} aria-label="Nome" />
                    <input className={ui.input} value={r.dosage} onChange={(e) => update(i, { dosage: e.target.value })} aria-label="Dosagem" />
                    <select className={ui.input} value={r.type} onChange={(e) => update(i, { type: e.target.value as MedicationType })} aria-label="Tipo">
                      {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <div className={styles.times}>
                      {r.times.map((t, ti) => (
                        <input key={ti} type="time" className={ui.input} value={t} aria-label={`Horário ${ti + 1}`}
                          onChange={(e) => update(i, { times: r.times.map((x, xi) => (xi === ti ? e.target.value : x)) })} />
                      ))}
                    </div>
                    <small>{r.durationDays ? `Duração: ${r.durationDays} dia(s) · ` : ''}Trecho: “{r.rawLine}”</small>
                  </div>
                  <button className={`${ui.iconBtn} ${ui.dangerIcon}`} onClick={() => setRows((x) => x!.filter((_, idx) => idx !== i))} aria-label="Descartar item"><Trash2 size={16} strokeWidth={1.75} /></button>
                </li>
              ))}
            </ul>
            <div className={styles.footer}>
              <button className={`${ui.btn} ${ui.primary}`} onClick={registerSelected} disabled={saving}><CheckCheck size={16} strokeWidth={1.75} /> {saving ? 'Cadastrando...' : 'Cadastrar selecionados'}</button>
            </div>
          </section>
        )}

        {text && (
          <details className={ui.card}>
            <summary>Ver texto reconhecido</summary>
            <pre className={styles.raw}>{text}</pre>
          </details>
        )}
      </div>
    </div>
  )
}
