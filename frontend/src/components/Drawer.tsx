import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import styles from './Drawer.module.scss'

interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode }

/** Dialogo modal acessivel (Esc fecha, foco entra no painel). */
export default function Drawer({ open, title, onClose, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} tabIndex={-1} className={styles.panel} role="dialog" aria-modal="true" aria-label={title}>
        <header className={styles.head}>
          <h2>{title}</h2>
          <button onClick={onClose} aria-label="Fechar"><X size={16} strokeWidth={1.75} /></button>
        </header>
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  )
}
