import type { ReactNode } from 'react'
import styles from './StatCard.module.scss'

interface Props { icon: ReactNode; label: string; value: string | number; hint?: string; tone?: 'primary' | 'success' | 'warning' | 'danger' }

export default function StatCard({ icon, label, value, hint, tone = 'primary' }: Props) {
  return (
    <div className={styles.stat}>
      <div className={styles.label}><span className={`${styles.icon} ${styles[tone]}`}>{icon}</span>{label}</div>
      <div className={styles.value}>{value}</div>
      {hint && <div className={styles.hint}>{hint}</div>}
    </div>
  )
}
