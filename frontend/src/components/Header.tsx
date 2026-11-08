import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, LogOut, Search, Settings } from 'lucide-react'
import styles from './Header.module.scss'
import Brand from './Brand'
import { ICON } from './icons'
import { useAuth } from '../context/AuthContext'
import { useAlerts } from '../hooks/useAlerts'
import { useDebounce } from '../hooks/useDebounce'
import { useDismiss } from '../hooks/useDismiss'

export default function Header() {
  const { user, logout } = useAuth()
  const alerts = useAlerts()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [term, setTerm] = useState(params.get('q') ?? '')
  const debounced = useDebounce(term, 350)
  const input = useRef<HTMLInputElement>(null)
  const [menu, setMenu] = useState<'alerts' | 'profile' | null>(null)
  const area = useRef<HTMLDivElement>(null)
  useDismiss(area, menu !== null, () => setMenu(null))

  // Pesquisa global: filtra a lista de medicamentos.
  useEffect(() => {
    const q = debounced.trim()
    if (!q && location.pathname !== '/medicamentos') return
    if (q === (params.get('q') ?? '') && location.pathname === '/medicamentos') return
    navigate(`/medicamentos${q ? `?q=${encodeURIComponent(q)}` : ''}`, { replace: location.pathname === '/medicamentos' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  // Atalho "/" para focar a busca.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) { e.preventDefault(); input.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const initials = (user?.name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()

  return (
    <header className={styles.header}>
      <span className={styles.mobileBrand}><Brand compact /></span>

      <label className={styles.search}>
        <Search {...ICON} />
        <span className="sr-only">Pesquisar medicamento</span>
        <input ref={input} value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Pesquisar medicamento" />
        <kbd>/</kbd>
      </label>

      <div className={styles.actions} ref={area}>
        <div className={styles.anchor}>
          <button className={styles.icon} onClick={() => setMenu(menu === 'alerts' ? null : 'alerts')} aria-expanded={menu === 'alerts'} aria-label={`Notificações${alerts.length ? `: ${alerts.length}` : ''}`}>
            <Bell {...ICON} />
            {alerts.length > 0 && <span className={styles.count}>{alerts.length}</span>}
          </button>
          {menu === 'alerts' && (
            <div className={styles.popover} role="dialog" aria-label="Notificações">
              <h3>Notificações</h3>
              {alerts.length === 0 ? <p className={styles.none}>Nenhum alerta no momento.</p> : (
                <ul>
                  {alerts.map((a) => (
                    <li key={a.id}>
                      <Link to={a.to} onClick={() => setMenu(null)}>
                        <span className={`${styles.dot} ${a.tone === 'bad' ? styles.bad : styles.warn}`} />
                        <span><strong>{a.title}</strong><small>{a.detail}</small></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className={styles.anchor}>
          <button className={styles.profile} onClick={() => setMenu(menu === 'profile' ? null : 'profile')} aria-expanded={menu === 'profile'} aria-label="Menu do perfil">
            <span className={styles.avatar}>{initials}</span>
            <span className={styles.name}>{user?.name}</span>
          </button>
          {menu === 'profile' && (
            <div className={styles.popover} role="menu">
              <p className={styles.email}>{user?.email}</p>
              <Link role="menuitem" to="/configuracoes" className={styles.item} onClick={() => setMenu(null)}><Settings {...ICON} />Configurações</Link>
              <button role="menuitem" className={styles.item} onClick={logout}><LogOut {...ICON} />Sair da conta</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
