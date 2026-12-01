import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'medicontrol-'));
process.env.DB_PATH = path.join(dir, 'test.sqlite');

let server: Server;
let base = '';
let token = '';
let closeDb: () => Promise<void>;

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const today = day(0);

async function call(method: string, url: string, body?: object) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const createMed = async (data: object = {}) =>
  (await call('POST', '/medications', { name: 'Teste', times: ['08:00'], startDate: day(-3), quantity: 10, ...data })).body;

const mark = (medicationId: number, status: string, date = today, time = '08:00') =>
  call('POST', '/doses', { medicationId, status, date, time, today });

const quantityOf = async (id: number): Promise<number> =>
  (await call('GET', '/medications')).body.find((m: { id: number }) => m.id === id).quantity;

before(async () => {
  const { app } = await import('./app');
  const { syncDatabase } = await import('./config/migrate');
  const { sequelize } = await import('./config/database');
  closeDb = () => sequelize.close();
  await syncDatabase();
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  token = (await call('POST', '/auth/register', { name: 'Ana', email: 'ana@teste.com', password: '123456' })).body.token;
});

after(async () => {
  server.close();
  await closeDb();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('rejeita data que não existe', async () => {
  const res = await call('POST', '/medications', { name: 'X', times: ['08:00'], startDate: '2026-02-30' });
  assert.equal(res.status, 400);
});

test('desfazer devolve só o que saiu do estoque', async () => {
  const med = await createMed({ quantity: 0 });
  await mark(med.id, 'taken');
  await mark(med.id, 'pending');
  assert.equal(await quantityOf(med.id), 0);
});

test('marcar duas vezes desconta uma vez', async () => {
  const med = await createMed();
  await mark(med.id, 'taken');
  await mark(med.id, 'taken');
  assert.equal(await quantityOf(med.id), 9);
  await mark(med.id, 'skipped');
  assert.equal(await quantityOf(med.id), 10);
});

test('não aceita dose futura', async () => {
  const med = await createMed();
  assert.equal((await mark(med.id, 'taken', day(5))).status, 400);
});

test('doses e reposições simultâneas mantêm o estoque correto', async () => {
  const times = ['08:00', '09:00', '10:00', '11:00', '13:00'];
  const med = await createMed({ times, quantity: 20 });
  const results = await Promise.all([
    ...times.map((time) => mark(med.id, 'taken', today, time)),
    call('POST', `/medications/${med.id}/restock`, { amount: 3 }),
    call('POST', `/medications/${med.id}/restock`, { amount: 4 }),
  ]);
  assert.ok(results.every((r) => r.status === 200));
  assert.equal(await quantityOf(med.id), 22);
});

test('mudar o horário preserva o histórico', async () => {
  const med = await createMed({ startDate: day(-2) });
  await mark(med.id, 'taken', day(-1));
  const history = async () =>
    (await call('GET', `/history?days=3&today=${today}&now=12:00`)).body
      .filter((d: { medicationId: number }) => d.medicationId === med.id)
      .map((d: { date: string; time: string; status: string }) => `${d.date} ${d.time} ${d.status}`);
  const before = await history();
  const res = await call('PUT', `/medications/${med.id}`, {
    name: 'Teste', times: ['09:00'], startDate: day(-2), quantity: 9, today,
  });
  assert.equal(res.status, 200);
  assert.deepEqual(await history(), before);
});

test('recusa sistólica menor que a diastólica', async () => {
  const res = await call('POST', '/metrics', { type: 'pressao', value: 70, value2: 90 });
  assert.equal(res.status, 400);
});

test('cadastro simultâneo e senha longa não causam erro 500', async () => {
  const data = { name: 'Bia', email: 'bia@teste.com', password: '123456' };
  const results = await Promise.all([call('POST', '/auth/register', data), call('POST', '/auth/register', data)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const long = await call('POST', '/auth/register', { ...data, email: 'c@teste.com', password: 'a'.repeat(80) });
  assert.equal(long.status, 400);
});

test('bloqueia o login após 10 senhas erradas', async () => {
  const attempt = () => call('POST', '/auth/login', { email: 'ana@teste.com', password: 'errada' });
  for (let i = 0; i < 10; i += 1) assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
});
