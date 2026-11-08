import styles from './SummaryStrip.module.scss'

interface Item { label: string; value: string | number; hint?: string; tone?: 'warn' | 'bad' }

/** Resumo horizontal: numeros em destaque separados por divisorias sutis. */
export default function SummaryStrip({ items }: { items: Item[] }) {
  return (
    <dl className={styles.strip}>
      {items.map((i) => (
        <div key={i.label} className={styles.item}>
          <dt>{i.label}</dt>
          <dd className={i.tone ? styles[i.tone] : ''}>{i.value}</dd>
          {i.hint && <span>{i.hint}</span>}
        </div>
      ))}
    </dl>
  )
}
