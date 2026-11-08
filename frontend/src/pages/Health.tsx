import { useMemo, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Health.module.scss'
import LineChart, { type Series } from '../components/LineChart'
import SummaryStrip from '../components/SummaryStrip'
import { ICON } from '../components/icons'
import { Empty, ErrorState, Loading } from '../components/States'
import { useAsync } from '../hooks/useAsync'
import { useToast } from '../context/ToastContext'
import { ApiError } from '../services/ApiClient'
import { metricApi } from '../services/endpoints'
import { formatDateTime, localInputToISO, nowLocalInput } from '../utils/date'
import type { Metric, MetricType } from '../types'

const META: Record<MetricType, { label: string; unit: string; min: number; max: number; step: string }> = {
  pressao: { label: 'Pressão arterial', unit: 'mmHg', min: 50, max: 260, step: '1' },
  glicemia: { label: 'Glicemia', unit: 'mg/dL', min: 20, max: 600, step: '1' },
  frequencia: { label: 'Frequência cardíaca', unit: 'bpm', min: 20, max: 240, step: '1' },
  peso: { label: 'Peso', unit: 'kg', min: 2, max: 500, step: '0.1' },
}

const fmt = (m: Metric) => (m.type === 'pressao' ? `${m.value}/${m.value2}` : String(m.value))

export default function Health() {
  const { notify } = useToast()
  const [type, setType] = useState<MetricType>('pressao')
  const meta = META[type]
  const { data, loading, error, reload } = useAsync(() => metricApi.list(type, 60), [type])

  const [value, setValue] = useState('')
  const [value2, setValue2] = useState('')
  const [when, setWhen] = useState(nowLocalInput())
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const sorted = useMemo(() => [...(data ?? [])].sort((a, b) => a.measuredAt.localeCompare(b.measuredAt)), [data])

  const series: Series[] = useMemo(() => {
    const point = (m: Metric, y: number) => ({ x: m.measuredAt, y })
    if (type === 'pressao') {
      return [
        { label: 'Sistólica', color: '#3730a3', points: sorted.map((m) => point(m, m.value)) },
        { label: 'Diastólica', color: '#8c8fe6', points: sorted.filter((m) => m.value2 !== null).map((m) => point(m, m.value2!)) },
      ]
    }
    return [{ label: meta.label, color: '#3730a3', points: sorted.map((m) => point(m, m.value)) }]
  }, [sorted, type, meta.label])

  const last = sorted.at(-1)
  const avg = sorted.length ? sorted.reduce((s, m) => s + m.value, 0) / sorted.length : null
  const avg2 = type === 'pressao' && sorted.length ? sorted.reduce((s, m) => s + (m.value2 ?? 0), 0) / sorted.length : null

  function changeType(t: MetricType) { setType(t); setValue(''); setValue2(''); setFormError('') }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setFormError('')
    const v = Number(value.replace(',', '.'))
    if (!value || Number.isNaN(v) || v < meta.min || v > meta.max) return setFormError(`Informe um valor entre ${meta.min} e ${meta.max} ${meta.unit}.`)
    let v2: number | undefined
    if (type === 'pressao') {
      v2 = Number(value2)
      if (!value2 || Number.isNaN(v2) || v2 < 30 || v2 > 160) return setFormError('Informe a diastólica (entre 30 e 160).')
      if (v2 >= v) return setFormError('A sistólica (maior) deve ser maior que a diastólica.')
    }
    if (!when) return setFormError('Informe a data e hora da medição.')
    setSaving(true)
    try {
      await metricApi.create({ type, value: v, value2: v2, measuredAt: localInputToISO(when), note: note.trim() || undefined })
      notify('Medição registrada.')
      setValue(''); setValue2(''); setNote(''); setWhen(nowLocalInput())
      await reload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function remove(m: Metric) {
    try { await metricApi.remove(m.id); notify('Medição removida.'); await reload() }
    catch { notify('Não foi possível remover.', 'error') }
  }

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}><div><h1>Métricas de saúde</h1><p>Registre medições e acompanhe a evolução.</p></div></div>

      <div className={ui.tabs} role="tablist" aria-label="Métrica">
        {(Object.keys(META) as MetricType[]).map((t) => (
          <button key={t} role="tab" aria-selected={t === type} className={t === type ? ui.on : ''} onClick={() => changeType(t)}>{META[t].label}</button>
        ))}
      </div>

      <div className={styles.layout}>
        <div className={styles.main}>
          <SummaryStrip items={[
            { label: 'Última medição', value: last ? fmt(last) : '—', hint: last ? `${meta.unit} · ${formatDateTime(last.measuredAt)}` : meta.unit },
            { label: 'Média do período', value: avg === null ? '—' : type === 'pressao' ? `${Math.round(avg)}/${Math.round(avg2!)}` : (Math.round(avg * 10) / 10).toString(), hint: `${sorted.length} medições` },
          ]} />

          <section className={styles.section} aria-labelledby="evolucao-h">
            <h2 id="evolucao-h">Evolução</h2>
            {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : sorted.length === 0 ? (
              <Empty title="Nenhuma medição ainda" hint="Registre a primeira no formulário." />
            ) : <LineChart series={series} unit={type === 'pressao' ? '' : ` ${meta.unit}`} />}
          </section>

          {sorted.length > 0 && (
            <section className={styles.section} aria-labelledby="registros-h">
              <h2 id="registros-h">Registros</h2>
              <ul className={styles.list}>
                {[...sorted].reverse().slice(0, 15).map((m) => (
                  <li key={m.id}>
                    <div><strong>{fmt(m)} <small>{meta.unit}</small></strong><span>{formatDateTime(m.measuredAt)}{m.note ? ` · ${m.note}` : ''}</span></div>
                    <button className={`${ui.iconBtn} ${ui.dangerIcon}`} onClick={() => remove(m)} aria-label="Remover medição"><Trash2 {...ICON} /></button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <form className={styles.form} onSubmit={submit} noValidate>
          <h2>Nova medição</h2>
          {type === 'pressao' ? (
            <div className={ui.row2}>
              <label className={ui.field}>Sistólica<input className={ui.input} type="number" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="120" /></label>
              <label className={ui.field}>Diastólica<input className={ui.input} type="number" inputMode="numeric" value={value2} onChange={(e) => setValue2(e.target.value)} placeholder="80" /></label>
            </div>
          ) : (
            <label className={ui.field}>{meta.label} ({meta.unit})
              <input className={ui.input} type="number" step={meta.step} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></label>
          )}
          <label className={ui.field}>Data e hora<input className={ui.input} type="datetime-local" value={when} max={nowLocalInput()} onChange={(e) => setWhen(e.target.value)} /></label>
          <label className={ui.field}>Observação <small>opcional</small><input className={ui.input} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: em jejum" /></label>
          {formError && <p className={ui.fieldError} role="alert">{formError}</p>}
          <button className={`${ui.btn} ${ui.primary}`} disabled={saving}>{saving ? 'Salvando…' : 'Registrar'}</button>
          <p className={ui.hint}>Registro pessoal. Converse com seu médico sobre os resultados.</p>
        </form>
      </div>
    </div>
  )
}
