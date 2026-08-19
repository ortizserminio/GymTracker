import AsyncStorage from '@react-native-async-storage/async-storage';

// Datos de salud importados desde la app Atajos (Apple Health).
// El atajo abre gymtracker://import?data=<json url-encoded>
//
// El JSON puede ser un objeto suelto o un array. Se aceptan claves cortas
// (las que salen más cómodas de montar en Atajos) y claves largas:
//   inicio | i | start      fin | f | end        kcal | c
//   fc | hr                 fcMax | hrMax        fuente | src
// Todos los campos salvo `inicio` son opcionales.

const CLAVE = 'salud';

// Tope defensivo: una URL manipulada no debería poder llenar AsyncStorage.
const MAX_WORKOUTS = 50;

// Margen para emparejar un workout del Watch con una sesión de la app.
const MARGEN_EMPAREJADO_MS = 3 * 60 * 60 * 1000; // 3 h

function parseFecha(v) {
  if (v === undefined || v === null || v === '') return null;

  if (typeof v === 'number') {
    // Atajos puede mandar segundos; JS espera milisegundos.
    const ms = v > 1e11 ? v : v * 1000;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }

  const s = String(v).trim();

  // "19/8/2026, 18:30" — formato español. Va ANTES del parseo genérico a
  // propósito: new Date("5/3/2026") no falla, lo interpreta como formato
  // estadounidense (3 de mayo) en vez de 5 de marzo. Si dejáramos que lo
  // resolviera él, las fechas con día <= 12 saldrían con el día y el mes
  // intercambiados en silencio. Las fechas ISO usan guiones, no barras,
  // así que esta rama nunca les afecta.
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const [, dia, mes, anio, hh = 0, mm = 0, ss = 0] = m;
    const dEs = new Date(+anio, +mes - 1, +dia, +hh, +mm, +ss);
    if (!isNaN(dEs.getTime())) return dEs;
  }

  let d = new Date(s);
  if (!isNaN(d.getTime())) return d;

  // "2026-08-19 18:30:00" — Atajos a veces separa con espacio en vez de T.
  d = new Date(s.replace(' ', 'T'));
  return isNaN(d.getTime()) ? null : d;
}

function parseNum(v) {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;

  let s = String(v).replace(/[^\d.,-]/g, '');
  if (s.includes('.') && s.includes(',')) {
    // "1.234,5" → formato español, el punto es separador de miles.
    s = s.replace(/\./g, '').replace(',', '.');
  } else {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

function primero(obj, ...claves) {
  for (const k of claves) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
  }
  return null;
}

// Id estable: dos importaciones del mismo entreno deben colisionar para
// que la segunda se detecte como duplicada en vez de duplicar la fila.
function construirId(inicio, fuente) {
  return `${inicio}|${fuente || '?'}`;
}

function normalizar(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const inicio = parseFecha(primero(raw, 'inicio', 'i', 'start', 'startDate'));
  if (!inicio) return null; // sin fecha de inicio el registro no sirve para nada

  const fin = parseFecha(primero(raw, 'fin', 'f', 'end', 'endDate'));
  const fuente = primero(raw, 'fuente', 'src', 'source');

  // Preferimos la duración derivada de inicio/fin; sólo si no hay `fin`
  // caemos en el campo `d`, que puede venir en minutos o en segundos.
  let duracionSeg = null;
  if (fin) {
    duracionSeg = Math.round((fin.getTime() - inicio.getTime()) / 1000);
    if (duracionSeg < 0) duracionSeg = null;
  } else {
    const d = parseNum(primero(raw, 'duracion', 'd', 'duration'));
    if (d !== null) duracionSeg = d < 600 ? Math.round(d * 60) : Math.round(d);
  }

  const inicioISO = inicio.toISOString();
  const uuid = primero(raw, 'uuid', 'id');

  return {
    id: uuid ? String(uuid) : construirId(inicioISO, fuente),
    inicio: inicioISO,
    fin: fin ? fin.toISOString() : null,
    duracionSeg,
    kcal: parseNum(primero(raw, 'kcal', 'c', 'calorias', 'energy')),
    fcMedia: parseNum(primero(raw, 'fc', 'hr', 'fcMedia')),
    fcMax: parseNum(primero(raw, 'fcMax', 'hrMax')),
    fuente: fuente ? String(fuente) : null,
    importadoEn: new Date().toISOString(),
  };
}

/**
 * Extrae los workouts de una URL entrante.
 * Devuelve { workouts, descartados } o lanza Error con un mensaje mostrable.
 */
export function parseImportURL(queryParams) {
  const data = queryParams?.data;
  if (!data) throw new Error('El enlace no traía ningún dato.');

  let json;
  try {
    json = JSON.parse(data);
  } catch {
    throw new Error('Los datos no son un JSON válido. Revisa el atajo.');
  }

  const lista = Array.isArray(json) ? json : [json];
  if (lista.length === 0) throw new Error('El atajo no encontró ningún entrenamiento.');

  const workouts = [];
  let descartados = 0;
  for (const raw of lista.slice(0, MAX_WORKOUTS)) {
    const w = normalizar(raw);
    if (w) workouts.push(w); else descartados++;
  }

  if (workouts.length === 0) {
    throw new Error('Ningún entrenamiento traía una fecha de inicio válida.');
  }
  return { workouts, descartados };
}

export const getSalud = async () => {
  try {
    const raw = await AsyncStorage.getItem(CLAVE);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

/**
 * Guarda los workouts, ignorando los que ya estaban.
 * Devuelve { nuevos, duplicados }.
 */
export const saveSalud = async (workouts) => {
  const actuales = await getSalud();
  const vistos = new Set(actuales.map(w => w.id));

  const nuevos = workouts.filter(w => !vistos.has(w.id));
  const duplicados = workouts.length - nuevos.length;

  if (nuevos.length > 0) {
    const todos = [...nuevos, ...actuales].sort(
      (a, b) => new Date(b.inicio) - new Date(a.inicio)
    );
    await AsyncStorage.setItem(CLAVE, JSON.stringify(todos));
  }
  return { nuevos: nuevos.length, duplicados };
};

/**
 * Busca el workout de Salud que corresponde a una sesión de la app.
 *
 * Las sesiones nuevas guardan horaInicio/horaFin; las antiguas sólo tienen
 * `fecha` (el instante en que se pulsó Guardar), así que para ésas el
 * intervalo degenera en un punto y el emparejado se hace por cercanía.
 */
export function buscarSalud(entrenamiento, listaSalud) {
  if (!entrenamiento || !listaSalud?.length) return null;

  const eIni = new Date(entrenamiento.horaInicio || entrenamiento.fecha).getTime();
  const eFin = new Date(entrenamiento.horaFin || entrenamiento.fecha).getTime();
  if (isNaN(eIni) || isNaN(eFin)) return null;

  let mejor = null;
  let mejorPuntuacion = -Infinity;

  for (const w of listaSalud) {
    const wIni = new Date(w.inicio).getTime();
    const wFin = new Date(w.fin || w.inicio).getTime();
    if (isNaN(wIni) || isNaN(wFin)) continue;

    const solape = Math.min(eFin, wFin) - Math.max(eIni, wIni);
    // Con solape puntúa el solape (más es mejor). Sin solape, puntúa el hueco
    // en negativo, de modo que "menos lejos" siempre gana.
    const puntuacion = solape >= 0
      ? solape
      : -Math.min(Math.abs(wIni - eFin), Math.abs(eIni - wFin));

    if (puntuacion > mejorPuntuacion) {
      mejorPuntuacion = puntuacion;
      mejor = w;
    }
  }

  if (mejorPuntuacion < -MARGEN_EMPAREJADO_MS) return null;
  return mejor;
}

export function formatearDuracion(seg) {
  if (seg === null || seg === undefined || seg < 0) return null;
  const h = Math.floor(seg / 3600);
  const m = Math.round((seg % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
