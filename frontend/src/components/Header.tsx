import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { Bell, Menu, Moon, Search, Settings, Sun } from 'lucide-react'
import styles from './Header.module.scss'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useDebounce } from '../hooks/useDebounce'
import { useTheme } from '../context/ThemeContext'

interface Props { onMenu: () => void }

export default function Header({ onMenu }: Props) {
  const { user } = useAuth()
  const { theme, toggle } = useTheme()
  const { todayDoses, medications } = useData()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [term, setTerm] = useState(params.get('q') ?? '')
  const debounced = useDebounce(term, 350)

  // Busca global: filtra a lista de medicamentos.
  useEffect(() => {
    if (!debounced && location.pathname !== '/medicamentos') return
    const q = debounced.trim()
    if (q === (params.get('q') ?? '')) return
    navigate(`/medicamentos${q ? `?q=${encodeURIComponent(q)}` : ''}`, { replace: location.pathname === '/medicamentos' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const alerts = todayDoses.filter((d) => d.overdue).length + medications.filter((m) => m.lowStock).length
  const initials = (user?.name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()

  return (
    <header className={styles.header}>
      <button className={styles.menu} onClick={onMenu} aria-label="Abrir menu"><Menu size={22} /></button>

      <label className={styles.search}>
        <Search size={18} />
        <span className="sr-only">Buscar medicamento</span>
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar medicamento..." />
      </label>

      <div className={styles.actions}>
        <button className={styles.icon} onClick={() => navigate('/')} aria-label={`Notificações: ${alerts} alertas`}>
          <Bell size={19} />
          {alerts > 0 && <span className={styles.badge}>{alerts}</span>}
        </button>
        <button className={styles.icon} onClick={toggle} aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'} title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}>
          {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <button className={styles.icon} onClick={() => navigate('/configuracoes')} aria-label="Configurações"><Settings size={19} /></button>
        <div className={styles.user}>
          <span className={styles.avatar}>{initials}</span>
          <span className={styles.name}>{user?.name.split(' ')[0]}</span>
        </div>
      </div>
    </header>
  )
}
