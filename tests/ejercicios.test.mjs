import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  claveEjercicio, buscarEnSesion, metricasSeries,
  construirIndice, seriePorEjercicio,
} from '../src/ejercicios.js';

const serie = (peso, reps, nota = '') => ({ peso, reps, nota });

const sesion = (over = {}) => ({
  id: 's1',
  rutinaId: 'r1',
  rutinaNombre: 'Push',
  fecha: '2026-08-19T18:00:00Z',
  ejercicios: [
    { id: 'e1', nombre: 'Press de banca', series: [serie('60', '10'), serie('65', '8')] },
  ],
  ...over,
});

test('la clave sale del id cuando existe', () => {
  assert.equal(claveEjercicio({ id: 'e1', nombre: 'Press' }), 'id:e1');
});

test('sin id cae al nombre', () => {
  assert.equal(claveEjercicio({ nombre: 'Press' }), 'nombre:Press');
});

test('un id no colisiona con el nombre de otro ejercicio', () => {
  assert.notEqual(claveEjercicio({ id: 'x' }), claveEjercicio({ nombre: 'x' }));
});

// Este es el fallo que motivó el cambio: la app deja renombrar ejercicios y
// antes todo se cruzaba por nombre, así que renombrar partía el histórico.
test('encuentra el ejercicio aunque lo hayan renombrado', () => {
  const encontrado = buscarEnSesion(sesion(), { id: 'e1', nombre: 'Press banca plano' });
  assert.equal(encontrado.nombre, 'Press de banca');
});

test('cae al nombre en sesiones antiguas sin id', () => {
  const antigua = { ejercicios: [{ nombre: 'Dominadas', series: [] }] };
  assert.ok(buscarEnSesion(antigua, { id: 'nuevo', nombre: 'Dominadas' }));
});

test('no inventa emparejamientos', () => {
  assert.equal(buscarEnSesion(sesion(), { id: 'zzz', nombre: 'Sentadilla' }), null);
  assert.equal(buscarEnSesion(null, { id: 'e1' }), null);
});

// --- métricas ---------------------------------------------------------------

test('peso máximo y volumen', () => {
  const m = metricasSeries([serie('60', '10'), serie('65', '8')]);
  assert.equal(m.pesoMax, 65);
  assert.equal(m.volumen, 60 * 10 + 65 * 8);
  assert.equal(m.repsTotales, 18);
});

// El peso máximo por sí solo ordenaba mal el esfuerzo real.
test('el volumen refleja el trabajo que el peso máximo ignora', () => {
  const muchasReps = metricasSeries([serie('60', '10'), serie('60', '10'), serie('60', '10')]);
  const unaPesada = metricasSeries([serie('65', '1')]);
  assert.ok(unaPesada.pesoMax > muchasReps.pesoMax);
  assert.ok(muchasReps.volumen > unaPesada.volumen);
});

test('ignora series vacías o a medias', () => {
  const m = metricasSeries([serie('', ''), serie('50', ''), serie('', '10')]);
  assert.equal(m.pesoMax, 50);
  assert.equal(m.volumen, 0);
});

test('aguanta series ausentes', () => {
  assert.equal(metricasSeries(undefined).pesoMax, 0);
  assert.equal(metricasSeries([]).volumen, 0);
});

// --- índice -----------------------------------------------------------------

test('agrupa el histórico por rutina y ejercicio', () => {
  const indice = construirIndice([sesion()], []);
  assert.equal(indice.length, 1);
  assert.equal(indice[0].nombre, 'Push');
  assert.equal(indice[0].ejercicios.length, 1);
});

test('renombrar no parte el histórico: usa el nombre vigente', () => {
  const rutinas = [{
    id: 'r1', nombre: 'Empuje',
    ejercicios: [{ id: 'e1', nombre: 'Press banca plano' }],
  }];
  // Dos sesiones guardadas con el nombre ANTIGUO.
  const historico = [sesion({ id: 's1' }), sesion({ id: 's2', fecha: '2026-08-12T18:00:00Z' })];
  const indice = construirIndice(historico, rutinas);

  assert.equal(indice.length, 1, 'no debe duplicarse la rutina');
  assert.equal(indice[0].nombre, 'Empuje', 'muestra el nombre nuevo');
  assert.equal(indice[0].ejercicios.length, 1, 'no debe duplicarse el ejercicio');
  assert.equal(indice[0].ejercicios[0].nombre, 'Press banca plano');
});

test('conserva el último nombre conocido de lo ya borrado', () => {
  const indice = construirIndice([sesion()], []); // rutina ya no existe
  assert.equal(indice[0].nombre, 'Push');
  assert.equal(indice[0].ejercicios[0].nombre, 'Press de banca');
});

test('la serie temporal va de más antigua a más reciente', () => {
  const historico = [
    sesion({ id: 's2', fecha: '2026-08-19T18:00:00Z' }),
    sesion({ id: 's1', fecha: '2026-08-12T18:00:00Z' }),
  ];
  const pts = seriePorEjercicio(historico, 'id:e1');
  assert.equal(pts.length, 2);
  assert.ok(new Date(pts[0].fecha) < new Date(pts[1].fecha));
});

test('la serie temporal sobrevive a un renombrado', () => {
  const historico = [sesion({ id: 's1' }), sesion({ id: 's2', fecha: '2026-08-12T18:00:00Z' })];
  assert.equal(seriePorEjercicio(historico, 'id:e1').length, 2);
});

test('ignora las sesiones que no incluyen el ejercicio', () => {
  const otra = sesion({ id: 's9', ejercicios: [{ id: 'e9', nombre: 'Remo', series: [] }] });
  assert.equal(seriePorEjercicio([sesion(), otra], 'id:e1').length, 1);
});
