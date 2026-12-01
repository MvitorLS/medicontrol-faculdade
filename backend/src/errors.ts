// Erro de negocio com codigo HTTP, tratado no middleware global.
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function requireDate(value: unknown, field: string): string {
  if (typeof value !== 'string' || !DATE_RE.test(value) || !isRealDate(value)) {
    throw new HttpError(400, `Campo "${field}" deve ser uma data válida no formato AAAA-MM-DD.`);
  }
  return value;
}

/** Rejeita datas que não existem no calendário (ex.: 2026-02-30). */
function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * "Hoje" no fuso do cliente. Só é aceito se estiver a no máximo um dia da data
 * UTC do servidor, o que cobre qualquer fuso horário.
 */
export function clientToday(value: unknown): string {
  const serverToday = new Date().toISOString().slice(0, 10);
  if (value === undefined || value === null || value === '') return serverToday;
  const today = requireDate(value, 'today');
  if (Math.abs(Date.parse(today) - Date.parse(serverToday)) > 86_400_000) {
    throw new HttpError(400, 'A data de hoje enviada não confere com a do servidor.');
  }
  return today;
}
