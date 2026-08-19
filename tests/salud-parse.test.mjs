import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseImportURL, buscarSalud, formatearDuracion,
} from '../src/salud-parse.js';

const enc = (o) => ({ data: JSON.stringify(o) });
const uno = (o) => parseImportURL(enc([o])).workouts[0];

test('lee un workout completo', () => {
  const w = uno({ i: '2026-08-19T18:30:00Z', f: '2026-08-19T19:45:00Z', c: 420, hr: 128 });
  assert.equal(w.duracionSeg, 4500);
  assert.equal(w.kcal, 420);
  assert.equal(w.fcMedia, 128);
});

test('acepta un objeto suelto además de un array', () => {
  const r = parseImportURL(enc({ inicio: '2026-08-19T18:30:00Z' }));
  assert.equal(r.workouts.length, 1);
});

test('acepta claves largas y cortas', () => {
  const a = uno({ i: '2026-08-19T18:30:00Z', c: '100' });
  const b = uno({ inicio: '2026-08-19T18:30:00Z', kcal: '100' });
  assert.equal(a.kcal, b.kcal);
});

test('fecha con espacio en lugar de T', () => {
  const w = uno({ i: '2026-08-19 18:30:00', f: '2026-08-19 19:00:00' });
  assert.equal(w.duracionSeg, 1800);
});

test('timestamps unix en segundos', () => {
  const w = uno({ i: 1755628200, f: 1755632700 });
  assert.equal(w.duracionSeg, 4500);
});

// new Date("5/3/2026") NO falla: lo interpreta como formato estadounidense
// (3 de mayo). Sin tratar las barras aparte, las fechas con día <= 12 salían
// con el día y el mes intercambiados sin dar ningún error.
test('formato español dd/mm/yyyy con día ambiguo', () => {
  const w = uno({ i: '5/3/2026 08:00' });
  const d = new Date(w.inicio);
  assert.equal(d.getDate(), 5);
  assert.equal(d.getMonth(), 2); // marzo
});

test('formato español con día inequívoco', () => {
  const d = new Date(uno({ i: '19/8/2026, 18:30' }).inicio);
  assert.equal(d.getDate(), 19);
  assert.equal(d.getMonth(), 7); // agosto
});

test('ISO tiene prioridad sobre el formato español', () => {
  const d = new Date(uno({ i: '2026-08-19T18:30:00Z' }).inicio);
  assert.equal(d.getUTCHours(), 18);
});

test('números en formato español', () => {
  assert.equal(uno({ i: '2026-08-19T18:30:00Z', c: '420,5' }).kcal, 420.5);
  assert.equal(uno({ i: '2026-08-19T18:30:00Z', c: '1.234,5' }).kcal, 1234.5);
  assert.equal(uno({ i: '2026-08-19T18:30:00Z', c: '420 kcal' }).kcal, 420);
});

test('duración en minutos cuando no hay fecha de fin', () => {
  assert.equal(uno({ i: '2026-08-19T18:30:00Z', d: 75 }).duracionSeg, 4500);
});

test('fin anterior al inicio deja la duración vacía', () => {
  const w = uno({ i: '2026-08-19T19:00:00Z', f: '2026-08-19T18:00:00Z' });
  assert.equal(w.duracionSeg, null);
});

test('descarta los registros sin fecha válida', () => {
  const r = parseImportURL(enc([{ i: '2026-08-19T18:30:00Z' }, { sinFecha: 1 }]));
  assert.equal(r.workouts.length, 1);
  assert.equal(r.descartados, 1);
});

test('limita cuántos workouts entran por una sola URL', () => {
  const muchos = Array(80).fill({ i: '2026-08-19T18:30:00Z' });
  assert.equal(parseImportURL(enc(muchos)).workouts.length, 50);
});

test('entradas inválidas lanzan un mensaje mostrable', () => {
  for (const entrada of [{}, { data: '{no json' }, enc([]), enc([{ x: 1 }])]) {
    assert.throws(() => parseImportURL(entrada), /\w/);
  }
});

// --- emparejado con las sesiones de la app ---------------------------------

const lista = parseImportURL(enc([
  { i: '2026-08-19T18:00:00Z', f: '2026-08-19T19:00:00Z', src: 'tarde' },
  { i: '2026-08-19T09:00:00Z', f: '2026-08-19T10:00:00Z', src: 'mañana' },
])).workouts;

test('empareja una sesión contenida en el workout', () => {
  const m = buscarSalud({ horaInicio: '2026-08-19T18:10:00Z', horaFin: '2026-08-19T18:50:00Z' }, lista);
  assert.equal(m.fuente, 'tarde');
});

test('distingue dos workouts del mismo día', () => {
  const m = buscarSalud({ horaInicio: '2026-08-19T09:05:00Z', horaFin: '2026-08-19T09:50:00Z' }, lista);
  assert.equal(m.fuente, 'mañana');
});

test('sesión antigua sin horas se empareja por cercanía', () => {
  const m = buscarSalud({ fecha: '2026-08-19T19:05:00Z' }, lista);
  assert.equal(m.fuente, 'tarde');
});

test('no empareja nada demasiado lejano', () => {
  assert.equal(buscarSalud({ fecha: '2026-08-19T01:00:00Z' }, lista), null);
});

test('entradas degeneradas devuelven null', () => {
  assert.equal(buscarSalud({ fecha: '2026-08-19T18:30:00Z' }, []), null);
  assert.equal(buscarSalud(null, lista), null);
  assert.equal(buscarSalud({ fecha: 'no-es-fecha' }, lista), null);
});

test('formatea duraciones', () => {
  assert.equal(formatearDuracion(4500), '1 h 15 min');
  assert.equal(formatearDuracion(1800), '30 min');
  assert.equal(formatearDuracion(null), null);
});
