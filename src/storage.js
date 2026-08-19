import AsyncStorage from '@react-native-async-storage/async-storage';

export const crearId = () => Date.now().toString();

export const getRutinas = async () => {
  try {
    const raw = await AsyncStorage.getItem('rutinas');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveRutina = async (rutina) => {
  const rutinas = await getRutinas();
  const idx = rutinas.findIndex(r => r.id === rutina.id);
  if (idx >= 0) rutinas[idx] = rutina;
  else rutinas.push(rutina);
  await AsyncStorage.setItem('rutinas', JSON.stringify(rutinas));
};

export const deleteRutina = async (id) => {
  const rutinas = await getRutinas();
  await AsyncStorage.setItem('rutinas', JSON.stringify(rutinas.filter(r => r.id !== id)));
};

export const getEntrenamientos = async () => {
  try {
    const raw = await AsyncStorage.getItem('entrenamientos');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveEntrenamiento = async (entrenamiento) => {
  const entrenamientos = await getEntrenamientos();
  await AsyncStorage.setItem('entrenamientos', JSON.stringify([entrenamiento, ...entrenamientos]));
};

export const getGimnasios = async () => {
  try {
    const raw = await AsyncStorage.getItem('gimnasios');
    if (raw) return JSON.parse(raw);
    const defaults = [{ id: 'gym1', nombre: 'Gimnasio 1' }, { id: 'gym2', nombre: 'Gimnasio 2' }];
    await AsyncStorage.setItem('gimnasios', JSON.stringify(defaults));
    return defaults;
  } catch { return []; }
};

export const saveGimnasio = async (gimnasio) => {
  const list = await getGimnasios();
  const idx = list.findIndex(g => g.id === gimnasio.id);
  if (idx >= 0) list[idx] = gimnasio; else list.push(gimnasio);
  await AsyncStorage.setItem('gimnasios', JSON.stringify(list));
};

export const deleteGimnasio = async (id) => {
  const list = await getGimnasios();
  await AsyncStorage.setItem('gimnasios', JSON.stringify(list.filter(g => g.id !== id)));
};
