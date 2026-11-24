import { useMemo, useState } from 'react'
import styles from './LineChart.module.scss'
import { formatDate } from '../utils/date'

export interface Series { label: string; color: string; points: { x: string; y: number }[] }

interface Props {
  series: Series[]
  unit?: string
  band?: { min: number; max: number } // faixa de referencia
  height?: number
}

const W = 640
const PAD = { l: 44, r: 16, t: 16, b: 30 }

/** Grafico de linhas feito a mao em SVG (sem biblioteca externa). */
export default function LineChart({ series, unit = '', band, height = 260 }: Props) {
  const [hover, setHover] = useState<number | null>(null)

  const model = useMemo(() => {
    const xs = Array.from(new Set(series.flatMap((s) => s.points.map((p) => p.x)))).sort()
    const ys = series.flatMap((s) => s.points.map((p) => p.y))
    if (band) ys.push(band.min, band.max)
    let min = Math.min(...ys)
    let max = Math.max(...ys)
    if (min === max) { min -= 1; max += 1 }
    const span = max - min
    min = Math.floor(min - span * 0.1)
    max = Math.ceil(max + span * 0.1)
    return { xs, min, max }
  }, [series, band])

  const { xs, min, max } = model
  const innerW = W - PAD.l - PAD.r
  const innerH = height - PAD.t - PAD.b
  const px = (i: number) => PAD.l + (xs.length === 1 ? innerW / 2 : (i / (xs.length - 1)) * innerW)
  const py = (v: number) => PAD.t + innerH - ((v - min) / (max - min)) * innerH
  const ticks = [0, 1, 2, 3, 4].map((i) => min + ((max - min) * i) / 4)
  const labelEvery = Math.ceil(xs.length / 7)

  return (
    <div className={styles.wrap}>
      <svg viewBox={`0 0 ${W} ${height}`} className={styles.svg} role="img" aria-label="Gráfico de evolução">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={py(t)} y2={py(t)} className={styles.grid} />
            <text x={PAD.l - 8} y={py(t) + 4} textAnchor="end" className={styles.axis}>{Math.round(t)}</text>
          </g>
        ))}
        {band && (
          <rect x={PAD.l} width={innerW} y={py(band.max)} height={Math.max(0, py(band.min) - py(band.max))} className={styles.band} />
        )}
        {xs.map((x, i) => i % labelEvery === 0 && (
          <text key={x} x={px(i)} y={height - 8} textAnchor="middle" className={styles.axis}>{formatDate(x.slice(0, 10))}</text>
        ))}

        {series.map((s) => {
          const pts = s.points.map((p) => ({ cx: px(xs.indexOf(p.x)), cy: py(p.y), p }))
          return (
            <g key={s.label}>
              <polyline fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" points={pts.map((q) => `${q.cx},${q.cy}`).join(' ')} />
              {pts.map((q) => <circle key={q.p.x} cx={q.cx} cy={q.cy} r={hover === xs.indexOf(q.p.x) ? 6 : 3.5} style={{ fill: "var(--surface)" }} stroke={s.color} strokeWidth={2} />)}
            </g>
          )
        })}

        {xs.map((x, i) => (
          <rect key={x} x={px(i) - innerW / xs.length / 2} y={PAD.t} width={innerW / xs.length} height={innerH} fill="transparent"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
        ))}
      </svg>

      {hover !== null && (
        <div className={styles.tip} style={{ left: `${(px(hover) / W) * 100}%` }}>
          <strong>{formatDate(xs[hover].slice(0, 10), { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
          {series.map((s) => {
            const p = s.points.find((q) => q.x === xs[hover])
            return p && <span key={s.label}><i style={{ background: s.color }} />{s.label}: {p.y}{unit}</span>
          })}
        </div>
      )}

      {series.length > 1 && (
        <div className={styles.legend}>
          {series.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label}</span>)}
        </div>
      )}
    </div>
  )
}
