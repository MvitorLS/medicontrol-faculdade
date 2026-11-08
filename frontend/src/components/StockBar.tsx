import styles from './StockBar.module.scss'
import type { Medication } from '../types'

export default function StockBar({ med }: { med: Medication }) {
  const perDay = med.unitsPerDose * Math.max(med.timesPerDay, 1)
  // Referencia visual: 30 dias de tratamento = barra cheia.
  const pct = Math.max(4, Math.min(100, Math.round((med.quantity / (perDay * 30)) * 100)))
  const tone = med.lowStock ? 'low' : pct < 40 ? 'mid' : 'ok'
  return (
    <div className={styles.wrap}>
      <div className={styles.bar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Estoque de ${med.name}`}>
        <div className={`${styles.fill} ${styles[tone]}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={styles.text}>
        {med.quantity} un.{med.daysLeft !== null && ` · ${med.daysLeft} dia${med.daysLeft === 1 ? '' : 's'}`}
      </span>
    </div>
  )
}
