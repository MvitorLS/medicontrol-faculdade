import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import styles from './Layout.module.scss'
import { useData } from '../context/DataContext'
import { useReminders } from '../hooks/useReminders'

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { todayDoses } = useData()
  // Mantem os lembretes ativos enquanto o app esta aberto, em qualquer pagina.
  useReminders(todayDoses)

  return (
    <div className={styles.shell}>
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      {menuOpen && <div className={styles.backdrop} onClick={() => setMenuOpen(false)} />}
      <div className={styles.main}>
        <Header onMenu={() => setMenuOpen(true)} />
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
