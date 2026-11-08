import { useRef, useState } from 'react'
import { Clock } from 'lucide-react'
import styles from './SnoozeMenu.module.scss'
import ui from '../styles/ui.module.scss'
import { ICON } from './icons'
import { useDismiss } from '../hooks/useDismiss'
import { addMinutes } from '../utils/doses'
import { toHHMM } from '../utils/date'

const OPTIONS = [{ label: '15 minutos', min: 15 }, { label: '30 minutos', min: 30 }, { label: '1 hora', min: 60 }]

/** Adiar dose: escolhe quanto tempo a partir de agora. */
export default function SnoozeMenu({ onPick, disabled }: { onPick: (until: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))

  return (
    <div className={styles.wrap} ref={ref}>
      <button className={`${ui.btn} ${ui.small} ${ui.ghost}`} onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} disabled={disabled}>
        <Clock {...ICON} size={14} />Adiar
      </button>
      {open && (
        <ul className={styles.menu} role="menu">
          {OPTIONS.map((o) => (
            <li key={o.min}>
              <button role="menuitem" onClick={() => { onPick(addMinutes(toHHMM(new Date()), o.min)); setOpen(false) }}>{o.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
