import AsyncStorage from '@react-native-async-storage/async-storage';

// Almacenamiento de los entrenamientos importados desde Salud. El parseo y el
// emparejado viven en salud-parse.js, sin dependencias, para poder probarlos.

const CLAVE = 'salud';

// Reexportado para que las pantallas sigan importando todo desde 'salud'.
export { parseImportURL, buscarSalud, formatearDuracion } from './salud-parse';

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

