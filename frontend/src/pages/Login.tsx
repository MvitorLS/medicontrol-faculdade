import { useState, type FormEvent } from 'react'
import { ShieldCheck, BellRing, ScanLine, HeartPulse } from 'lucide-react'
import styles from './Login.module.scss'
import Logo from '../components/Logo'
import ui from '../styles/ui.module.scss'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../services/ApiClient'

export default function Login() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (mode === 'register' && name.trim().length < 2) return setError('Informe seu nome.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Informe um e-mail válido.')
    if (password.length < 6) return setError('A senha deve ter pelo menos 6 caracteres.')
    setBusy(true)
    try {
      if (mode === 'login') await login(email, password)
      else await register(name.trim(), email, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar.')
    } finally {
      setBusy(false)
    }
  }

  const fillDemo = () => { setMode('login'); setEmail('demo@medicontrol.com'); setPassword('demo1234') }

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.brand}><span><Logo size={28} /></span> MediControl</div>
        <h1>Seus remédios e sua saúde, no controle.</h1>
        <p>Organize horários, acompanhe o estoque e registre pressão, glicemia e peso em um só lugar.</p>
        <ul>
          <li><BellRing size={20} /> Lembretes na hora de cada dose</li>
          <li><ScanLine size={20} /> Leitura automática de receitas</li>
          <li><HeartPulse size={20} /> Evolução das suas métricas de saúde</li>
          <li><ShieldCheck size={20} /> Seus dados ficam protegidos por login</li>
        </ul>
      </section>

      <section className={styles.formSide}>
        <form className={styles.card} onSubmit={submit} noValidate>
          <h2>{mode === 'login' ? 'Bem-vindo de volta' : 'Criar conta'}</h2>
          <p className={styles.sub}>{mode === 'login' ? 'Entre para ver sua agenda de hoje.' : 'Leva menos de um minuto.'}</p>

          {mode === 'register' && (
            <label className={ui.field}><span>Nome</span>
              <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          )}
          <label className={ui.field}><span>E-mail</span>
            <input className={ui.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          <label className={ui.field}><span>Senha</span>
            <input className={ui.input} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>

          {error && <div className={styles.error} role="alert">{error}</div>}

          <button className={`${ui.btn} ${ui.primary}`} disabled={busy}>
            {busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
          {mode === 'login' && <button type="button" className={ui.btn} onClick={fillDemo}>Usar conta de demonstração</button>}

          <p className={styles.switch}>
            {mode === 'login' ? 'Ainda não tem conta?' : 'Já tem conta?'}{' '}
            <button type="button" className={ui.link} onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>
              {mode === 'login' ? 'Cadastre-se' : 'Entrar'}
            </button>
          </p>
        </form>
      </section>
    </div>
  )
}
