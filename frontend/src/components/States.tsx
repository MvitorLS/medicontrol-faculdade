import type { ReactNode } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import styles from './States.module.scss'
import ui from '../styles/ui.module.scss'

export function Loading({ label = 'Carregando...' }: { label?: string }) {
  return (
    <div className={styles.box} role="status">
      <Loader2 className={styles.spin} size={26} />
      <span>{label}</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={styles.box} role="alert">
      <AlertCircle size={28} color="#dc2626" />
      <span>{message}</span>
      {onRetry && <button className={ui.btn} onClick={onRetry}>Tentar novamente</button>}
    </div>
  )
}

export function Empty({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className={styles.box}>
      <div className={styles.emptyIcon}>{icon}</div>
      <strong>{title}</strong>
      {hint && <span>{hint}</span>}
      {action}
    </div>
  )
}
