import { useMemo, useState, type FormEvent } from 'react'
import { Activity, Droplet, Heart, Scale, Trash2 } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Health.module.scss'
import LineChart, { type Series } from '../components/LineChart'
import StatCard from '../components/StatCard'
import { Empty, ErrorState, Loading } from '../components/States'
import { useAsync } from '../hooks/useAsync'
import { useToast } from '../context/ToastContext'
import { ApiError } from '../services/ApiClient'
import { metricApi } from '../services/endpoints'
import { formatDateTime, localInputToISO, nowLocalInput } from '../utils/date'
import type { Metric, MetricType } from '../types'

const META: Record<MetricType, { label: string; unit: string; icon: typeof Heart; min: number; max: number; step: string }> = {
  pressao: { label: 'Pressão arterial', unit: 'mmHg', icon: Activity, min: 50, max: 260, step: '1' },
  glicemia: { label: 'Glicemia', unit: 'mg/dL', icon: Droplet, min: 20, max: 600, step: '1' },
  frequencia: { label: 'Frequência cardíaca', unit: 'bpm', icon: Heart, min: 20, max: 240, step: '1' },
  peso: { label: 'Peso', unit: 'kg', icon: Scale, min: 2, max: 500, step: '0.1' },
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
        { label: 'Sistólica', color: '#6366f1', points: sorted.map((m) => point(m, m.value)) },
        { label: 'Diastólica', color: '#f97316', points: sorted.filter((m) => m.value2 !== null).map((m) => point(m, m.value2!)) },
      ]
    }
    return [{ label: meta.label, color: '#6366f1', points: sorted.map((m) => point(m, m.value)) }]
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
      <div className={ui.pageHead}><div><h1>Métricas de saúde</h1><p>Registre suas medições e acompanhe a evolução.</p></div></div>

      <div className={ui.tabs} role="tablist">
        {(Object.keys(META) as MetricType[]).map((t) => {
          const Icon = META[t].icon
          return <button key={t} role="tab" aria-selected={t === type} className={t === type ? ui.on : ''} onClick={() => changeType(t)}><Icon size={15} style={{ verticalAlign: -2, marginRight: 6 }} />{META[t].label}</button>
        })}
      </div>

      <div className={styles.layout}>
        <div className={ui.stack}>
          <div className={ui.statGroup}>
            <StatCard icon={<meta.icon size={22} />} label="Última medição" value={last ? `${fmt(last)}` : '—'} hint={last ? `${meta.unit} · ${formatDateTime(last.measuredAt)}` : meta.unit} />
            <StatCard icon={<Activity size={22} />} label="Média" value={avg === null ? '—' : type === 'pressao' ? `${Math.round(avg)}/${Math.round(avg2!)}` : (Math.round(avg * 10) / 10).toString()} hint={`${sorted.length} medições`} tone="success" />
          </div>

          <section className={ui.card}>
            <div className={ui.cardTitle}><h2>Evolução — {meta.label}</h2></div>
            {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : sorted.length === 0 ? (
              <Empty icon={<meta.icon size={26} />} title="Nenhuma medição ainda" hint="Registre a primeira no formulário ao lado." />
            ) : <LineChart series={series} unit={type === 'pressao' ? '' : ` ${meta.unit}`} />}
          </section>

          {sorted.length > 0 && (
            <section className={ui.card}>
              <div className={ui.cardTitle}><h2>Registros</h2></div>
              <ul className={styles.list}>
                {[...sorted].reverse().slice(0, 15).map((m) => (
                  <li key={m.id}>
                    <div><strong>{fmt(m)} <small>{meta.unit}</small></strong><span>{formatDateTime(m.measuredAt)}{m.note ? ` · ${m.note}` : ''}</span></div>
                    <button className={`${ui.iconBtn} ${ui.dangerIcon}`} onClick={() => remove(m)} aria-label="Remover medição"><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <form className={`${ui.card} ${styles.form}`} onSubmit={submit} noValidate>
          <h2>Nova medição</h2>
          {type === 'pressao' ? (
            <div className={ui.row2}>
              <label className={ui.field}><span>Sistólica</span><input className={ui.input} type="number" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="120" /></label>
              <label className={ui.field}><span>Diastólica</span><input className={ui.input} type="number" inputMode="numeric" value={value2} onChange={(e) => setValue2(e.target.value)} placeholder="80" /></label>
            </div>
          ) : (
            <label className={ui.field}><span>{meta.label} ({meta.unit})</span>
              <input className={ui.input} type="number" step={meta.step} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></label>
          )}
          <label className={ui.field}><span>Data e hora</span><input className={ui.input} type="datetime-local" value={when} max={nowLocalInput()} onChange={(e) => setWhen(e.target.value)} /></label>
          <label className={ui.field}><span>Observação <small>(opcional)</small></span><input className={ui.input} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: em jejum" /></label>
          {formError && <div className={styles.error} role="alert">{formError}</div>}
          <button className={`${ui.btn} ${ui.primary}`} disabled={saving}>{saving ? 'Salvando...' : 'Registrar'}</button>
          <p className={styles.disclaimer}>Os valores são apenas um registro pessoal. Converse com seu médico sobre os resultados.</p>
        </form>
      </div>
    </div>
  )
}
