import { BellRing, Info, LogOut, UserRound } from 'lucide-react'
import ui from '../styles/ui.module.scss'
import styles from './Settings.module.scss'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { useReminders } from '../hooks/useReminders'

export default function Settings() {
  const { user, logout } = useAuth()
  const { todayDoses } = useData()
  const { notify } = useToast()
  const reminders = useReminders(todayDoses)

  async function toggle() {
    const ok = await reminders.setEnabled(!reminders.enabled)
    if (!ok) notify('Permissão de notificação negada no navegador.', 'error')
    else notify(reminders.enabled ? 'Lembretes desativados.' : 'Lembretes ativados.', 'info')
  }

  function test() {
    if (reminders.permission === 'granted') new Notification('MediControl', { body: 'Lembretes funcionando!' })
  }

  return (
    <div className={ui.page}>
      <div className={ui.pageHead}><div><h1>Configurações</h1><p>Perfil e preferências do aplicativo.</p></div></div>

      <div className={ui.stack} style={{ maxWidth: 720 }}>
        <section className={ui.card}>
          <div className={ui.cardTitle}><h2><UserRound size={18} style={{ verticalAlign: -3, marginRight: 8 }} />Perfil</h2></div>
          <dl className={styles.dl}><dt>Nome</dt><dd>{user?.name}</dd><dt>E-mail</dt><dd>{user?.email}</dd></dl>
        </section>

        <section className={ui.card}>
          <div className={ui.cardTitle}><h2><BellRing size={18} style={{ verticalAlign: -3, marginRight: 8 }} />Lembretes</h2></div>
          {!reminders.supported ? <p className={styles.muted}>Seu navegador não suporta notificações.</p> : (
            <>
              <div className={styles.row}>
                <div><strong>Notificações no navegador</strong>
                  <p className={styles.muted}>Avisa na hora de cada dose enquanto o MediControl estiver aberto em alguma aba.</p></div>
                <button role="switch" aria-checked={reminders.enabled && reminders.permission === 'granted'} onClick={toggle}
                  className={`${styles.switch} ${reminders.enabled && reminders.permission === 'granted' ? styles.on : ''}`}><span /></button>
              </div>
              {reminders.permission === 'denied' && <p className={styles.warn}>As notificações estão bloqueadas. Libere nas configurações do site no navegador.</p>}
              {reminders.enabled && reminders.permission === 'granted' && <button className={`${ui.btn} ${ui.small}`} onClick={test}>Enviar notificação de teste</button>}
            </>
          )}
        </section>

        <section className={ui.card}>
          <div className={ui.cardTitle}><h2><Info size={18} style={{ verticalAlign: -3, marginRight: 8 }} />Aviso importante</h2></div>
          <p className={styles.muted}>O MediControl é uma ferramenta de organização pessoal e <strong>não substitui orientação médica</strong>. A leitura de receitas é automática e pode errar: sempre confira os dados antes de salvar e siga a prescrição do seu médico.</p>
        </section>

        <button className={`${ui.btn} ${ui.danger}`} style={{ width: 'fit-content' }} onClick={logout}><LogOut size={16} /> Sair da conta</button>
      </div>
    </div>
  )
}
