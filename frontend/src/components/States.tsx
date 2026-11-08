import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import styles from './States.module.scss'
import ui from '../styles/ui.module.scss'

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className={styles.box} role="status">
      <Loader2 className={styles.spin} size={18} strokeWidth={1.75} />
      <span>{label}</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={styles.box} role="alert">
      <strong>Não foi possível carregar</strong>
      <span>{message}</span>
      {onRetry && <button className={ui.btn} onClick={onRetry}>Tentar novamente</button>}
    </div>
  )
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className={styles.box}>
      <strong>{title}</strong>
      {hint && <span>{hint}</span>}
      {action}
    </div>
  )
}
