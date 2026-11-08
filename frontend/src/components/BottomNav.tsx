import { useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { LogOut, MoreHorizontal } from 'lucide-react'
import styles from './BottomNav.module.scss'
import { ICON } from './icons'
import { HEALTH_LINKS, MAIN_LINKS, SETTINGS_LINK } from './nav'
import { useAuth } from '../context/AuthContext'
import { useDismiss } from '../hooks/useDismiss'

const PRIMARY = ['/', '/agenda', '/medicamentos', '/estoque']

/** Navegacao do celular: barra inferior + folha "Mais". */
export default function BottomNav() {
  const [open, setOpen] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)
  const { logout } = useAuth()
  useDismiss(sheet, open, () => setOpen(false))

  const primary = PRIMARY.map((to) => MAIN_LINKS.find((l) => l.to === to)!)
  const more = [...MAIN_LINKS.filter((l) => !PRIMARY.includes(l.to)), ...HEALTH_LINKS, SETTINGS_LINK]

  return (
    <div ref={sheet}>
      {open && (
        <div className={styles.sheet} role="menu">
          {more.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} role="menuitem" onClick={() => setOpen(false)} className={({ isActive }) => `${styles.sheetLink} ${isActive ? styles.on : ''}`}>
              <Icon {...ICON} />{label}
            </NavLink>
          ))}
          <button role="menuitem" className={styles.sheetLink} onClick={logout}><LogOut {...ICON} />Sair da conta</button>
        </div>
      )}
      <nav className={styles.bar} aria-label="Navegação">
        {primary.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} className={({ isActive }) => `${styles.item} ${isActive ? styles.on : ''}`}>
            <Icon size={20} strokeWidth={1.75} />
            <span>{label}</span>
          </NavLink>
        ))}
        <button className={`${styles.item} ${open ? styles.on : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <MoreHorizontal size={20} strokeWidth={1.75} />
          <span>Mais</span>
        </button>
      </nav>
    </div>
  )
}
