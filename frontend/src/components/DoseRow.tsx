import { useState } from 'react'
import { AlarmClockPlus, Check, X, RotateCcw, Clock } from 'lucide-react'
import styles from './DoseRow.module.scss'
import { addMinutes, dueTime, isOpen, STATUS_LABELS } from '../utils/doses'
import { clock } from '../utils/date'
import type { Dose, DoseStatus } from '../types'

interface Props {
  dose: Dose
  onMark: (dose: Dose, status: DoseStatus, snoozedUntil?: string) => void
  readOnly?: boolean
}

const SNOOZE = [{ minutes: 15, label: '15 min' }, { minutes: 30, label: '30 min' }, { minutes: 60, label: '1 h' }]

export default function DoseRow({ dose, onMark, readOnly }: Props) {
  const [snoozing, setSnoozing] = useState(false)
  const state = dose.overdue ? 'overdue' : dose.status
  const open = isOpen(dose)
  const today = dose.date === clock().today

  function snooze(minutes: number) {
    // conta a partir de agora ou do horário previsto, o que for mais tarde
    const now = clock().now
    const base = dueTime(dose) > now ? dueTime(dose) : now
    setSnoozing(false)
    onMark(dose, 'snoozed', addMinutes(base, minutes))
  }

  return (
    <div className={`${styles.row} ${styles[state]}`}>
      <span className={styles.time}><Clock size={14} />{dose.time}</span>
      <div className={styles.info}>
        <strong>{dose.name}</strong>
        <span>{dose.dosage}{dose.status === 'snoozed' && ` · adiada para ${dose.snoozedUntil}`}</span>
      </div>

      {open && !readOnly ? (
        <div className={styles.actions}>
          {snoozing ? (
            <>
              {SNOOZE.map((s) => <button key={s.minutes} className={styles.chip} onClick={() => snooze(s.minutes)}>{s.label}</button>)}
              <button className={`${styles.btn} ${styles.undo}`} onClick={() => setSnoozing(false)} aria-label="Cancelar adiamento" title="Cancelar">
                <X size={15} />
              </button>
            </>
          ) : (
            <>
              {dose.overdue && <span className={styles.late}>Atrasado</span>}
              <button className={`${styles.btn} ${styles.ok}`} onClick={() => onMark(dose, 'taken')} aria-label={`Marcar ${dose.name} das ${dose.time} como tomado`} title="Tomei">
                <Check size={18} />
              </button>
              {today && (
                <button className={`${styles.btn} ${styles.later}`} onClick={() => setSnoozing(true)} aria-label={`Adiar ${dose.name} das ${dose.time}`} title="Adiar">
                  <AlarmClockPlus size={17} />
                </button>
              )}
              <button className={`${styles.btn} ${styles.no}`} onClick={() => onMark(dose, 'skipped')} aria-label={`Pular ${dose.name} das ${dose.time}`} title="Pular">
                <X size={18} />
              </button>
            </>
          )}
        </div>
      ) : (
        <div className={styles.actions}>
          <span className={`${styles.tag} ${styles[`tag_${dose.status}`]}`}>{STATUS_LABELS[dose.status]}</span>
          {!readOnly && (dose.status === 'taken' || dose.status === 'skipped') && (
            <button className={`${styles.btn} ${styles.undo}`} onClick={() => onMark(dose, 'pending')} aria-label="Desfazer" title="Desfazer">
              <RotateCcw size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
