import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import BottomNav from './BottomNav'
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
      <a href="#conteudo" className={styles.skip}>Ir para o conteúdo</a>
      <Sidebar />
      <div className={styles.main}>
        <Header />
        <main id="conteudo" className={styles.content}>
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  )
}
