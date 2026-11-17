import { Outlet } from 'react-router-dom'
import Header from './Header'
import styles from './Layout.module.scss'
import { useData } from '../context/DataContext'
import { useReminders } from '../hooks/useReminders'

export default function Layout() {
  const { todayDoses } = useData()
  // Mantem os lembretes ativos enquanto o app esta aberto, em qualquer pagina.
  useReminders(todayDoses)

  return (
    <div className={styles.shell}>
      <Header />
      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  )
}
