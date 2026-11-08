import { Check, X, RotateCcw, Clock } from 'lucide-react'
import styles from './DoseRow.module.scss'
import type { Dose } from '../types'

interface Props {
  dose: Dose
  onMark: (dose: Dose, status: 'taken' | 'skipped' | 'pending') => void
  readOnly?: boolean
}

const LABELS = { taken: 'Tomado', skipped: 'Pulado', missed: 'Esquecido', pending: 'Pendente' } as const

export default function DoseRow({ dose, onMark, readOnly }: Props) {
  const state = dose.overdue ? 'overdue' : dose.status
  return (
    <div className={`${styles.row} ${styles[state]}`}>
      <span className={styles.time}><Clock size={14} />{dose.time}</span>
      <div className={styles.info}>
        <strong>{dose.name}</strong>
        <span>{dose.dosage}</span>
      </div>

      {dose.status === 'pending' && !readOnly ? (
        <div className={styles.actions}>
          {dose.overdue && <span className={styles.late}>Atrasado</span>}
          <button className={`${styles.btn} ${styles.ok}`} onClick={() => onMark(dose, 'taken')} aria-label={`Marcar ${dose.name} das ${dose.time} como tomado`} title="Tomei">
            <Check size={18} />
          </button>
          <button className={`${styles.btn} ${styles.no}`} onClick={() => onMark(dose, 'skipped')} aria-label={`Pular ${dose.name} das ${dose.time}`} title="Pular">
            <X size={18} />
          </button>
        </div>
      ) : (
        <div className={styles.actions}>
          <span className={`${styles.tag} ${styles[`tag_${dose.status}`]}`}>{LABELS[dose.status]}</span>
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
