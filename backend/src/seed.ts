import bcrypt from 'bcryptjs';
import 'dotenv/config';
import { sequelize } from './config/database';
import { syncDatabase } from './config/migrate';
import { DoseLog, Medication, Metric, User } from './models';
import { addDays } from './services/ScheduleService';

/** Cria um usuario de demonstracao com medicamentos, historico e metricas. */
async function seed() {
  await syncDatabase();
  const email = 'demo@medicontrol.com';
  const old = await User.findOne({ where: { email } });
  if (old) {
    await DoseLog.destroy({ where: { userId: old.id } });
    await Medication.destroy({ where: { userId: old.id } });
    await Metric.destroy({ where: { userId: old.id } });
    await old.destroy();
  }

  const user = await User.create({
    name: 'Matheus Demo',
    email,
    passwordHash: await bcrypt.hash('demo1234', 10),
  });

  const today = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local
  const meds = await Medication.bulkCreate([
    { userId: user.id, name: 'Losartana', initialQuantity: 30, minStock: 5, type: 'comprimido', dosage: '50mg', quantity: 24, unitsPerDose: 1, times: ['08:00'], startDate: addDays(today, -60), endDate: null, notes: 'Tomar com agua, de preferencia pela manha.' },
    { userId: user.id, name: 'Metformina', initialQuantity: 60, minStock: 6, type: 'comprimido', dosage: '850mg', quantity: 5, unitsPerDose: 1, times: ['08:00', '20:00'], startDate: addDays(today, -60), endDate: null, notes: 'Tomar apos as refeicoes.' },
    { userId: user.id, name: 'Omeprazol', initialQuantity: 28, minStock: 5, type: 'capsula', dosage: '20mg', quantity: 18, unitsPerDose: 1, times: ['07:00'], startDate: addDays(today, -30), endDate: null, notes: 'Em jejum.' },
    { userId: user.id, name: 'Vitamina D', initialQuantity: 60, minStock: 8, type: 'gotas', dosage: '2000UI', quantity: 40, unitsPerDose: 2, times: ['12:00'], startDate: addDays(today, -20), endDate: null, notes: null },
    { userId: user.id, name: 'Amoxicilina', initialQuantity: 21, minStock: 6, type: 'capsula', dosage: '500mg', quantity: 12, unitsPerDose: 1, times: ['06:00', '14:00', '22:00'], startDate: addDays(today, -3), endDate: addDays(today, 4), notes: 'Tratamento de 7 dias.' },
  ]);

  // historico dos ultimos 7 dias: quase tudo tomado, algumas puladas/esquecidas
  let n = 0;
  for (let back = 7; back >= 1; back -= 1) {
    const date = addDays(today, -back);
    for (const med of meds) {
      if (med.startDate > date) continue;
      for (const time of med.times) {
        n += 1;
        if (n % 9 === 0) continue; // esquecida
        await DoseLog.create({
          userId: user.id,
          medicationId: med.id,
          date,
          time,
          status: n % 13 === 0 ? 'skipped' : 'taken',
          takenAt: n % 13 === 0 ? null : new Date(`${date}T${time}:00`),
        });
      }
    }
  }

  // metricas dos ultimos 14 dias
  for (let back = 13; back >= 0; back -= 1) {
    const at = new Date(`${addDays(today, -back)}T07:30:00`);
    const wobble = (seedN: number, amp: number) => Math.round(Math.sin(back * seedN) * amp);
    await Metric.bulkCreate([
      { userId: user.id, type: 'pressao', value: 124 + wobble(1.3, 8), value2: 82 + wobble(0.9, 5), measuredAt: at, note: null },
      { userId: user.id, type: 'glicemia', value: 98 + wobble(1.1, 14), value2: null, measuredAt: at, note: 'Em jejum' },
      { userId: user.id, type: 'frequencia', value: 74 + wobble(1.7, 6), value2: null, measuredAt: at, note: null },
      { userId: user.id, type: 'peso', value: Number((78.4 - (13 - back) * 0.08).toFixed(1)), value2: null, measuredAt: at, note: null },
    ]);
  }

  console.log('Usuario de demonstracao criado: demo@medicontrol.com / demo1234');
}

seed()
  .then(() => sequelize.close())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
