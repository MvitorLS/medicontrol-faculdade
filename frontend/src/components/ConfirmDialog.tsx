import Drawer from './Drawer'
import ui from '../styles/ui.module.scss'
import styles from './ConfirmDialog.module.scss'

interface Props {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

/** Confirmacao para acoes destrutivas. */
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Remover', onConfirm, onCancel }: Props) {
  return (
    <Drawer open={open} title={title} onClose={onCancel}>
      <p className={styles.text}>{message}</p>
      <div className={styles.actions}>
        <button className={ui.btn} onClick={onCancel}>Cancelar</button>
        <button className={`${ui.btn} ${ui.danger}`} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Drawer>
  )
}
