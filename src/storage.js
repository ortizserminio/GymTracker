import AsyncStorage from '@react-native-async-storage/async-storage';

// Ids con sufijo aleatorio: sólo con Date.now() dos pulsaciones en el mismo
// milisegundo generaban el mismo id, y los save* machacan por id.
export const crearId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// --- Serialización de escrituras -------------------------------------------
// Todos los save*/delete* hacen leer-modificar-escribir. Si dos se solapan, el
// segundo parte de una lectura vieja y se pierde el primero. Encadenamos todas
// las mutaciones en una única promesa para que no puedan entrelazarse.
let cola = Promise.resolve();
function enCola(fn) {
  const siguiente = cola.then(fn, fn);
  // Que un fallo no deje la cola envenenada para las escrituras siguientes.
  cola = siguiente.catch(() => {});
  return siguiente;
}

// --- Caché en memoria -------------------------------------------------------
// Cada pantalla releía y re-parseaba el JSON completo en cada useFocusEffect.
// Guardamos lo ya parseado y lo invalidamos al escribir.
const cache = new Map();

async function leer(clave, porDefecto) {
  if (cache.has(clave)) return cache.get(clave);
  try {
    const raw = await AsyncStorage.getItem(clave);
    const valor = raw ? JSON.parse(raw) : porDefecto;
    cache.set(clave, valor);
    return valor;
  } catch {
    return porDefecto;
  }
}

async function escribir(clave, valor) {
  await AsyncStorage.setItem(clave, JSON.stringify(valor));
  cache.set(clave, valor);
}

export function invalidarCache() {
  cache.clear();
}

// --- Rutinas ----------------------------------------------------------------

export const getRutinas = () => leer('rutinas', []);

export const saveRutina = (rutina) => enCola(async () => {
  const rutinas = await leer('rutinas', []);
  const idx = rutinas.findIndex(r => r.id === rutina.id);
  const copia = [...rutinas];
  if (idx >= 0) copia[idx] = rutina; else copia.push(rutina);
  await escribir('rutinas', copia);
});

export const deleteRutina = (id) => enCola(async () => {
  const rutinas = await leer('rutinas', []);
  await escribir('rutinas', rutinas.filter(r => r.id !== id));
});

// --- Entrenamientos ---------------------------------------------------------

export const getEntrenamientos = () => leer('entrenamientos', []);

export const saveEntrenamiento = (entrenamiento) => enCola(async () => {
  const lista = await leer('entrenamientos', []);
  await escribir('entrenamientos', [entrenamiento, ...lista]);
});

export const updateEntrenamiento = (entrenamiento) => enCola(async () => {
  const lista = await leer('entrenamientos', []);
  const idx = lista.findIndex(e => e.id === entrenamiento.id);
  if (idx < 0) return;
  const copia = [...lista];
  copia[idx] = entrenamiento;
  await escribir('entrenamientos', copia);
});

export const deleteEntrenamiento = (id) => enCola(async () => {
  const lista = await leer('entrenamientos', []);
  await escribir('entrenamientos', lista.filter(e => e.id !== id));
});

// --- Gimnasios --------------------------------------------------------------

export const getGimnasios = async () => {
  const lista = await leer('gimnasios', null);
  if (lista) return lista;
  const defaults = [{ id: 'gym1', nombre: 'Gimnasio 1' }, { id: 'gym2', nombre: 'Gimnasio 2' }];
  await enCola(() => escribir('gimnasios', defaults));
  return defaults;
};

export const saveGimnasio = (gimnasio) => enCola(async () => {
  const lista = await leer('gimnasios', []);
  const idx = lista.findIndex(g => g.id === gimnasio.id);
  const copia = [...lista];
  if (idx >= 0) copia[idx] = gimnasio; else copia.push(gimnasio);
  await escribir('gimnasios', copia);
});

export const deleteGimnasio = (id) => enCola(async () => {
  const lista = await leer('gimnasios', []);
  await escribir('gimnasios', lista.filter(g => g.id !== id));
});

// Último gimnasio usado, para no preguntarlo en cada entrenamiento.
export const getUltimoGimnasio = () => leer('ultimoGimnasio', null);
export const setUltimoGimnasio = (gym) => enCola(() => escribir('ultimoGimnasio', gym));

// --- Borradores de entrenamiento --------------------------------------------
// Las series vivían sólo en useState: una llamada entrante o un bloqueo de
// pantalla que hiciera a iOS descartar la app se llevaba la sesión entera.

const claveBorrador = (rutinaId) => `borrador:${rutinaId}`;

export const getBorrador = async (rutinaId) => {
  try {
    const raw = await AsyncStorage.getItem(claveBorrador(rutinaId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

// Sin pasar por la cola ni por la caché: se llama en cada tecla y debe ser
// barato. Es una clave propia por rutina, así que no compite con nadie.
export const saveBorrador = async (rutinaId, borrador) => {
  try {
    await AsyncStorage.setItem(claveBorrador(rutinaId), JSON.stringify(borrador));
  } catch {
    // Un borrador que no se guarda no debe romper el entrenamiento en curso.
  }
};

export const deleteBorrador = async (rutinaId) => {
  try {
    await AsyncStorage.removeItem(claveBorrador(rutinaId));
  } catch {
    // idem
  }
};

// --- Datos de ejemplo -------------------------------------------------------
// El seed corría en cada arranque comprobando "¿hay 0 entrenamientos?", así que
// si algún día te quedabas a cero volvían a aparecer. Ahora se marca con una
// bandera y sólo se siembra una vez en la vida de la instalación.

export const getSeedHecho = () => leer('seedHecho', false);
export const setSeedHecho = () => enCola(() => escribir('seedHecho', true));

// Los datos sembrados antes de que existiera la marca `demo` sólo se pueden
// reconocer por sus ids fijos.
const RUTINAS_DEMO = ['1000', '2000', '3000'];
const ENTRENAMIENTOS_DEMO = [
  ...Array.from({ length: 8 }, (_, i) => `p${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `l${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `g${i + 1}`),
];

export const esRutinaDemo = (r) => r?.demo === true || RUTINAS_DEMO.includes(r?.id);
export const esEntrenamientoDemo = (e) => e?.demo === true || ENTRENAMIENTOS_DEMO.includes(e?.id);

export const contarDatosDemo = async () => {
  const [rutinas, entrenamientos] = await Promise.all([getRutinas(), getEntrenamientos()]);
  return {
    rutinas: rutinas.filter(esRutinaDemo).length,
    entrenamientos: entrenamientos.filter(esEntrenamientoDemo).length,
  };
};

/**
 * Borra rutinas y entrenamientos de ejemplo, conservando lo tuyo.
 * Las rutinas de ejemplo sólo se borran si no tienen sesiones reales colgando.
 */
export const borrarDatosDemo = () => enCola(async () => {
  const entrenamientos = await leer('entrenamientos', []);
  const rutinas = await leer('rutinas', []);

  const quedan = entrenamientos.filter(e => !esEntrenamientoDemo(e));
  const rutinasConDatosReales = new Set(quedan.map(e => e.rutinaId));

  await escribir('entrenamientos', quedan);
  await escribir(
    'rutinas',
    rutinas.filter(r => !esRutinaDemo(r) || rutinasConDatosReales.has(r.id))
  );
});
