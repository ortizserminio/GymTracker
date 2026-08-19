// Identidad de rutinas y ejercicios a lo largo del histórico.
//
// Antes todo se cruzaba por NOMBRE, y como la app permite renombrar, en cuanto
// cambiabas "Press banca" por "Press de banca" el histórico se partía en dos:
// Progreso mostraba dos ejercicios distintos y desaparecía la referencia de la
// última sesión. Los entrenamientos ya guardaban el `id` de cada ejercicio, así
// que basta con cruzar por ahí y usar el nombre sólo para mostrar.

/**
 * Clave estable de un ejercicio. El id es lo normal; el prefijo evita que un
 * id numérico antiguo colisione con el nombre de otro ejercicio.
 */
export function claveEjercicio(ej) {
  if (!ej) return null;
  return ej.id ? `id:${ej.id}` : `nombre:${ej.nombre}`;
}

export function claveRutina(entrenamiento) {
  if (!entrenamiento) return null;
  return entrenamiento.rutinaId
    ? `id:${entrenamiento.rutinaId}`
    : `nombre:${entrenamiento.rutinaNombre}`;
}

/**
 * Busca un ejercicio dentro de una sesión pasada.
 * Primero por id; si esa sesión es tan antigua que no lo tiene, por nombre.
 */
export function buscarEnSesion(sesion, ejercicio) {
  if (!sesion?.ejercicios || !ejercicio) return null;
  if (ejercicio.id) {
    const porId = sesion.ejercicios.find(x => x.id === ejercicio.id);
    if (porId) return porId;
  }
  return sesion.ejercicios.find(x => x.nombre === ejercicio.nombre) || null;
}

/**
 * Métricas de una lista de series.
 *
 * `volumen` (Σ peso × reps) es la medida de carga real: 3×10 con 60 kg son
 * 1800 y 1×1 con 65 son 65. La gráfica usaba sólo `pesoMax`, que decía lo
 * contrario. Se devuelven las dos y el usuario elige.
 */
export function metricasSeries(series) {
  let pesoMax = 0;
  let volumen = 0;
  let repsTotales = 0;

  for (const s of series || []) {
    const peso = parseFloat(s.peso);
    const reps = parseFloat(s.reps);
    const pesoOk = Number.isFinite(peso) && peso > 0;
    const repsOk = Number.isFinite(reps) && reps > 0;

    if (pesoOk && peso > pesoMax) pesoMax = peso;
    if (pesoOk && repsOk) volumen += peso * reps;
    if (repsOk) repsTotales += reps;
  }
  return { pesoMax, volumen, repsTotales };
}

/**
 * Índice de rutinas y ejercicios con datos, para los selectores de Progreso.
 *
 * Los nombres a mostrar salen de las rutinas ACTUALES cuando existen, de forma
 * que renombrar algo actualiza toda su historia en vez de partirla. Para lo que
 * ya se borró, se cae al último nombre conocido en el histórico.
 */
export function construirIndice(entrenamientos, rutinas = []) {
  // Nombres vigentes, por clave.
  const nombresRutina = new Map();
  const nombresEjercicio = new Map();
  for (const r of rutinas) {
    nombresRutina.set(`id:${r.id}`, r.nombre);
    for (const ej of r.ejercicios || []) {
      nombresEjercicio.set(claveEjercicio(ej), ej.nombre);
    }
  }

  const porRutina = new Map();

  for (const e of entrenamientos) {
    const kRutina = claveRutina(e);
    if (!kRutina) continue;

    if (!porRutina.has(kRutina)) {
      porRutina.set(kRutina, {
        clave: kRutina,
        rutinaId: e.rutinaId || null,
        nombre: nombresRutina.get(kRutina) || e.rutinaNombre || 'Sin nombre',
        ejercicios: new Map(),
      });
    }
    const grupo = porRutina.get(kRutina);

    for (const ej of e.ejercicios || []) {
      const kEj = claveEjercicio(ej);
      if (!kEj) continue;
      if (!grupo.ejercicios.has(kEj)) {
        grupo.ejercicios.set(kEj, {
          clave: kEj,
          id: ej.id || null,
          nombre: nombresEjercicio.get(kEj) || ej.nombre || 'Sin nombre',
        });
      }
    }
  }

  return [...porRutina.values()].map(g => ({
    ...g,
    ejercicios: [...g.ejercicios.values()],
  }));
}

/**
 * Serie temporal de un ejercicio, de más antiguo a más reciente.
 */
export function seriePorEjercicio(entrenamientos, claveEj) {
  return entrenamientos
    .map(e => {
      const ej = (e.ejercicios || []).find(x => claveEjercicio(x) === claveEj);
      if (!ej) return null;
      const m = metricasSeries(ej.series);
      return { fecha: e.fecha, ...m, totalSeries: (ej.series || []).length };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
}
