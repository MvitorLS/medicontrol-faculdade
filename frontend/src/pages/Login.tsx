import { useState, type FormEvent } from 'react'
import styles from './Login.module.scss'
import ui from '../styles/ui.module.scss'
import Brand from '../components/Brand'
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

  return (
    <div className={styles.page}>
      <form className={styles.card} onSubmit={submit} noValidate>
        <Brand />
        <div className={styles.head}>
          <h1>{mode === 'login' ? 'Entrar' : 'Criar conta'}</h1>
          <p>{mode === 'login' ? 'Acesse sua agenda de medicamentos.' : 'Cadastre-se para organizar seus medicamentos.'}</p>
        </div>

        {mode === 'register' && (
          <label className={ui.field}>Nome
            <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
        )}
        <label className={ui.field}>E-mail
          <input className={ui.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label className={ui.field}>Senha
          <input className={ui.input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>

        {error && <p className={ui.fieldError} role="alert">{error}</p>}

        <button className={`${ui.btn} ${ui.primary} ${styles.submit}`} disabled={busy}>{busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}</button>

        <p className={styles.switch}>
          {mode === 'login' ? 'Não tem conta?' : 'Já tem conta?'}{' '}
          <button type="button" className={ui.link} onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>{mode === 'login' ? 'Cadastre-se' : 'Entrar'}</button>
        </p>
        {mode === 'login' && (
          <p className={styles.demo}>Demonstração: <button type="button" className={ui.link} onClick={() => { setEmail('demo@medicontrol.com'); setPassword('demo1234') }}>preencher conta de teste</button></p>
        )}
      </form>
    </div>
  )
}
