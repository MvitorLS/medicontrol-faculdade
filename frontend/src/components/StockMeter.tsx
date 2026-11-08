import styles from './StockMeter.module.scss'
import type { Medication } from '../types'

/** Barra fina de estoque: preenchimento relativo a quantidade inicial. */
export default function StockMeter({ med, showText = true }: { med: Medication; showText?: boolean }) {
  const base = Math.max(med.initialQuantity, med.quantity, 1)
  const pct = Math.min(100, Math.round((med.quantity / base) * 100))
  const tone = med.quantity === 0 ? 'bad' : med.lowStock ? 'warn' : 'ok'
  return (
    <div className={styles.wrap}>
      <div className={styles.bar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Estoque de ${med.name}`}>
        <div className={`${styles.fill} ${styles[tone]}`} style={{ width: `${pct}%` }} />
      </div>
      {showText && (
        <span className={styles.text}>
          {med.quantity} un.{med.daysLeft !== null && <small> · {med.daysLeft} d</small>}
        </span>
      )}
    </div>
  )
}
