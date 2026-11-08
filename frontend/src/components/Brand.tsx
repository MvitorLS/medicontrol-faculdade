import styles from './Brand.module.scss'

export default function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={styles.brand}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="#3730A3" />
        <path d="M10 5h4v5h5v4h-5v5h-4v-5H5v-4h5z" fill="#fff" />
      </svg>
      <span className={compact ? styles.hideMobile : undefined}>MediControl</span>
    </span>
  )
}
