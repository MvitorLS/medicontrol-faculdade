import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { DataProvider } from './context/DataContext'
import Layout from './components/Layout'
import { Loading } from './components/States'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Medications from './pages/Medications'
import MedicationEdit from './pages/MedicationEdit'
import Schedule from './pages/Schedule'
import HistoryPage from './pages/HistoryPage'
import Stock from './pages/Stock'
import Health from './pages/Health'
import Prescriptions from './pages/Prescriptions'
import Reports from './pages/Reports'
import Settings from './pages/Settings'

export default function App() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) return <Login />

  return (
    <BrowserRouter>
      <DataProvider key={user.id}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="medicamentos" element={<Medications />} />
            <Route path="medicamentos/:id" element={<MedicationEdit />} />
            <Route path="agenda" element={<Schedule />} />
            <Route path="historico" element={<HistoryPage />} />
            <Route path="estoque" element={<Stock />} />
            <Route path="saude" element={<Health />} />
            <Route path="receitas" element={<Prescriptions />} />
            <Route path="relatorios" element={<Reports />} />
            <Route path="configuracoes" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </DataProvider>
    </BrowserRouter>
  )
}
