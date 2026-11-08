import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PrescriptionParser } from './PrescriptionParser';

const parser = new PrescriptionParser();

test('extrai medicamento, dose, frequencia 8/8h e duracao', () => {
  const [med] = parser.parse('1. Amoxicilina 500mg - tomar 1 capsula de 8/8h por 7 dias');
  assert.equal(med.name, 'Amoxicilina');
  assert.equal(med.dosage, '500mg');
  assert.equal(med.type, 'capsula');
  assert.equal(med.timesPerDay, 3);
  assert.equal(med.durationDays, 7);
});

test('le "2x ao dia" e "a cada 12 horas"', () => {
  const list = parser.parse(
    ['Dipirona 500 mg', 'Tomar 1 comprimido 2x ao dia', 'Losartana 50mg', 'a cada 12 horas'].join('\n'),
  );
  assert.equal(list.length, 2);
  assert.equal(list[0].timesPerDay, 2);
  assert.equal(list[1].timesPerDay, 2);
});

test('ignora cabecalho (CRM, paciente) e junta duplicados', () => {
  const list = parser.parse(
    ['Dr. Joao CRM 12345 PR', 'Paciente: Maria', 'Ibuprofeno 600mg', 'Ibuprofeno 600mg'].join('\n'),
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Ibuprofeno');
});

test('sem frequencia no texto assume 1x ao dia', () => {
  const [med] = parser.parse('Vitamina D 2000UI');
  assert.equal(med.timesPerDay, 1);
  assert.deepEqual(med.times, ['08:00']);
});
