import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Pill, CalendarDays, History, Boxes, HeartPulse, ScanLine, BarChart3, Settings, X,
} from 'lucide-react'
import styles from './Sidebar.module.scss'
import Logo from './Logo'

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/medicamentos', label: 'Meus medicamentos', icon: Pill },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/historico', label: 'Histórico', icon: History },
  { to: '/estoque', label: 'Estoque', icon: Boxes },
  { to: '/saude', label: 'Métricas de saúde', icon: HeartPulse },
  { to: '/receitas', label: 'Receitas', icon: ScanLine },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
]

interface Props { open: boolean; onClose: () => void }

export default function Sidebar({ open, onClose }: Props) {
  return (
    <aside className={`${styles.sidebar} ${open ? styles.open : ''}`}>
      <div className={styles.brand}>
        <span className={styles.logo}><Logo size={26} /></span>
        <span>MediControl</span>
        <button className={styles.close} onClick={onClose} aria-label="Fechar menu"><X size={20} /></button>
      </div>

      <nav className={styles.nav} aria-label="Principal">
        {LINKS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onClose}
            className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
          >
            <Icon size={19} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className={styles.tip}>
        <strong>Dica</strong>
        <p>Ative os lembretes em Configurações para ser avisado na hora de cada dose.</p>
      </div>
    </aside>
  )
}
