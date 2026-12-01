/**
 * Fila para operações que leem e depois gravam estoque ou agenda.
 * Evita atualizações perdidas e o erro SQLITE_BUSY em requisições simultâneas
 * (a API roda em um único processo).
 */
let queue: Promise<unknown> = Promise.resolve();

export function withStockLock<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}
