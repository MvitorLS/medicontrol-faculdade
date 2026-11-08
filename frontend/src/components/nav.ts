import {
  Activity, BarChart3, CalendarDays, History, LayoutDashboard, Package, Pill, ScanLine, Settings,
} from 'lucide-react'

export const MAIN_LINKS = [
  { to: '/', label: 'Visão geral', icon: LayoutDashboard },
  { to: '/medicamentos', label: 'Medicamentos', icon: Pill },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/historico', label: 'Histórico', icon: History },
  { to: '/estoque', label: 'Estoque', icon: Package },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
]

export const HEALTH_LINKS = [
  { to: '/saude', label: 'Métricas de saúde', icon: Activity },
  { to: '/receitas', label: 'Ler receita', icon: ScanLine },
]

export const SETTINGS_LINK = { to: '/configuracoes', label: 'Configurações', icon: Settings }
