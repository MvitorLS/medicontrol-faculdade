import { NavLink } from 'react-router-dom'
import styles from './Sidebar.module.scss'
import Brand from './Brand'
import { ICON } from './icons'
import { HEALTH_LINKS, MAIN_LINKS, SETTINGS_LINK } from './nav'

type Item = { to: string; label: string; icon: typeof SETTINGS_LINK.icon }

function Links({ items }: { items: Item[] }) {
  return (
    <>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>
          <Icon {...ICON} />
          <span>{label}</span>
        </NavLink>
      ))}
    </>
  )
}

export default function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}><Brand /></div>
      <nav className={styles.nav} aria-label="Principal">
        <Links items={MAIN_LINKS} />
        <span className={styles.group}>Saúde</span>
        <Links items={HEALTH_LINKS} />
      </nav>
      <nav className={styles.bottom} aria-label="Preferências">
        <Links items={[SETTINGS_LINK]} />
      </nav>
    </aside>
  )
}
