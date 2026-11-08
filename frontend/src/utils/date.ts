const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function toHHMM(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Relogio do navegador enviado ao servidor (evita problemas de fuso). */
export function clock() {
  const now = new Date()
  return { today: toISODate(now), now: toHHMM(now) }
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' }) {
  return parseISODate(iso.slice(0, 10)).toLocaleDateString('pt-BR', opts)
}

export function formatDateTime(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} · ${toHHMM(d)}`
}

export function weekday(iso: string, style: 'short' | 'long' = 'short') {
  return parseISODate(iso).toLocaleDateString('pt-BR', { weekday: style }).replace('.', '')
}

export function greeting(hour = new Date().getHours()) {
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

/** Converte "YYYY-MM-DDTHH:MM" local para ISO UTC. */
export function localInputToISO(value: string): string {
  return new Date(value).toISOString()
}

export function nowLocalInput(): string {
  const d = new Date()
  return `${toISODate(d)}T${toHHMM(d)}`
}
