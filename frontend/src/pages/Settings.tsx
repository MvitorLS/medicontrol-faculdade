import ui from '../styles/ui.module.scss'
import styles from './Settings.module.scss'
import { LogOut } from 'lucide-react'
import { ICON } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { useReminders } from '../hooks/useReminders'

export default function Settings() {
  const { user, logout } = useAuth()
  const { todayDoses } = useData()
  const { notify } = useToast()
  const reminders = useReminders(todayDoses)
  const on = reminders.enabled && reminders.permission === 'granted'

  async function toggle() {
    const ok = await reminders.setEnabled(!reminders.enabled)
    if (!ok) notify('Permissão de notificação negada no navegador.', 'error')
    else notify(reminders.enabled ? 'Lembretes desativados.' : 'Lembretes ativados.', 'info')
  }

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}><div><h1>Configurações</h1><p>Preferências e notificações.</p></div></div>

      <div className={styles.sections}>
        <section>
          <h2>Perfil</h2>
          <dl className={styles.dl}><dt>Nome</dt><dd>{user?.name}</dd><dt>E-mail</dt><dd>{user?.email}</dd></dl>
        </section>

        <section>
          <h2>Notificações</h2>
          {!reminders.supported ? <p className={ui.muted}>Este navegador não suporta notificações.</p> : (
            <>
              <div className={styles.row}>
                <div>
                  <strong id="lembretes-label">Lembretes de dose</strong>
                  <p className={ui.muted}>Avisa no horário de cada dose enquanto o MediControl estiver aberto em alguma aba.</p>
                </div>
                <button role="switch" aria-checked={on} aria-labelledby="lembretes-label" onClick={toggle} className={`${styles.switch} ${on ? styles.on : ''}`}><span /></button>
              </div>
              {reminders.permission === 'denied' && <p className={styles.warn}>As notificações estão bloqueadas. Libere nas configurações do site no navegador.</p>}
              {on && <button className={`${ui.btn} ${ui.small}`} onClick={() => new Notification('MediControl', { body: 'Os lembretes estão funcionando.' })}>Enviar notificação de teste</button>}
            </>
          )}
        </section>

        <section>
          <h2>Aviso</h2>
          <p className={ui.muted}>O MediControl organiza o uso de medicamentos e não substitui orientação médica. A leitura de receitas é automática e pode errar: confira os dados antes de salvar e siga a prescrição do seu médico.</p>
        </section>

        <section>
          <button className={`${ui.btn} ${ui.danger}`} onClick={logout}><LogOut {...ICON} />Sair da conta</button>
        </section>
      </div>
    </div>
  )
}
