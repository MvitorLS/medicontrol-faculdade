import { Check, X } from 'lucide-react'
import styles from './DoseItem.module.scss'
import ui from '../styles/ui.module.scss'
import SnoozeMenu from './SnoozeMenu'
import { ICON } from './icons'
import { unitLabel } from '../utils/doses'
import type { Dose, DoseStatus } from '../types'

interface Props {
  dose: Dose
  onMark: (dose: Dose, status: DoseStatus, snoozedUntil?: string) => void
  readOnly?: boolean
}

function statusOf(d: Dose): { label: string; cls: string } {
  if (d.status === 'taken') return { label: 'Tomada', cls: ui.pillOk }
  if (d.status === 'skipped') return { label: 'Não tomada', cls: '' }
  if (d.status === 'missed') return { label: 'Esquecida', cls: ui.pillBad }
  if (d.status === 'snoozed') return { label: `Adiada para ${d.snoozedUntil}`, cls: d.overdue ? ui.pillWarn : ui.pillInfo }
  return d.overdue ? { label: 'Atrasada', cls: ui.pillWarn } : { label: 'Pendente', cls: '' }
}

/** Linha da agenda: horario, medicamento, status e acoes. */
export default function DoseItem({ dose, onMark, readOnly }: Props) {
  const st = statusOf(dose)
  const open = dose.status === 'pending' || dose.status === 'snoozed'
  const undoable = dose.status === 'taken' || dose.status === 'skipped' || dose.status === 'snoozed'

  return (
    <li className={styles.row}>
      <span className={styles.time}>{dose.time}</span>
      <div className={styles.info}>
        <strong>{dose.name}</strong>
        <span>{dose.dosage} · {unitLabel(dose.type, dose.units)}</span>
      </div>
      <span className={`${ui.pill} ${st.cls} ${styles.status}`}>{st.label}</span>
      {!readOnly && (
        <div className={styles.actions}>
          {open && (
            <>
              <button className={`${ui.btn} ${ui.small}`} onClick={() => onMark(dose, 'taken')} aria-label={`Marcar ${dose.name} das ${dose.time} como tomada`}>
                <Check {...ICON} size={14} />Tomei
              </button>
              <SnoozeMenu onPick={(until) => onMark(dose, 'snoozed', until)} />
              <button className={`${ui.btn} ${ui.small} ${ui.ghost}`} onClick={() => onMark(dose, 'skipped')} aria-label={`Marcar ${dose.name} das ${dose.time} como não tomada`}>
                <X {...ICON} size={14} />Não tomei
              </button>
            </>
          )}
          {!open && undoable && (
            <button className={`${ui.btn} ${ui.small} ${ui.ghost}`} onClick={() => onMark(dose, 'pending')}>Desfazer</button>
          )}
        </div>
      )}
    </li>
  )
}
