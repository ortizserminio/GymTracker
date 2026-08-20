import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, StatusBar, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LineChart } from 'react-native-chart-kit';
import { getEntrenamientos, getRutinas } from '../storage';
import { construirIndice, seriePorEjercicio } from '../ejercicios';
import { colors, radius, shadow } from '../theme';

const { width } = Dimensions.get('window');

// Máximo de etiquetas en el eje X: con una por sesión se solapaban pasadas ~8.
const MAX_ETIQUETAS = 6;

const COMPUESTOS = [
  'sentadilla', 'peso muerto', 'press de banca', 'press inclinado',
  'press plano', 'press decline', 'press militar', 'dominadas',
  'remo', 'fondos', 'hip thrust', 'prensa', 'jalón', 'jalon',
];

function esCompuesto(nombre) {
  const n = (nombre || '').toLowerCase();
  return COMPUESTOS.some(c => n.includes(c));
}

const METRICAS = {
  pesoMax: { etiqueta: 'Peso máximo', sub: 'Peso máximo por sesión (kg)', unidad: 'kg', decimales: 1 },
  volumen: { etiqueta: 'Volumen', sub: 'Carga total por sesión (peso × reps)', unidad: 'kg', decimales: 0 },
};

export default function ProgresoScreen() {
  const [entrenamientos, setEntrenamientos] = useState([]);
  const [rutinas, setRutinas] = useState([]);
  const [claveRutinaSel, setClaveRutinaSel] = useState(null);
  const [claveEjercicioSel, setClaveEjercicioSel] = useState(null);
  const [gimnasioFiltro, setGimnasioFiltro] = useState(null);
  const [metrica, setMetrica] = useState('pesoMax');

  const cargar = useCallback(() => {
    let vivo = true;
    (async () => {
      const [data, rts] = await Promise.all([getEntrenamientos(), getRutinas()]);
      if (!vivo) return;
      setEntrenamientos(data);
      setRutinas(rts);
    })();
    return () => { vivo = false; };
  }, []);

  useFocusEffect(cargar);

  // Todo lo derivado se recalcula por composición. Antes `cargar` construía el
  // índice dentro de un useCallback con dependencias [], así que se quedaba con
  // el gimnasioFiltro del primer render: al volver a la pestaña el chip seguía
  // marcado pero la lista mostraba todos los gimnasios.
  const entrenamientosFiltrados = useMemo(() => (
    gimnasioFiltro ? entrenamientos.filter(e => e.gimnasioId === gimnasioFiltro) : entrenamientos
  ), [entrenamientos, gimnasioFiltro]);

  const gimnasiosConDatos = useMemo(() => {
    const map = new Map();
    entrenamientos.forEach(e => {
      if (e.gimnasioId) map.set(e.gimnasioId, e.gimnasioNombre || e.gimnasioId);
    });
    return [...map].map(([id, nombre]) => ({ id, nombre }));
  }, [entrenamientos]);

  const indice = useMemo(() => {
    const grupos = construirIndice(entrenamientosFiltrados, rutinas);
    grupos.forEach(g => {
      g.ejercicios.sort((a, b) => {
        const aC = esCompuesto(a.nombre), bC = esCompuesto(b.nombre);
        if (aC && !bC) return -1;
        if (!aC && bC) return 1;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
    });
    return grupos;
  }, [entrenamientosFiltrados, rutinas]);

  // La selección se conserva mientras siga existiendo; sólo se cae a la
  // primera opción cuando la elegida desaparece del índice. Antes cada vuelta
  // a la pestaña te devolvía a la primera rutina y al primer ejercicio.
  const rutinaActiva = useMemo(() => (
    indice.find(g => g.clave === claveRutinaSel) || indice[0] || null
  ), [indice, claveRutinaSel]);

  const ejercicioActivo = useMemo(() => {
    if (!rutinaActiva) return null;
    return rutinaActiva.ejercicios.find(e => e.clave === claveEjercicioSel)
      || rutinaActiva.ejercicios[0]
      || null;
  }, [rutinaActiva, claveEjercicioSel]);

  const puntos = useMemo(() => (
    ejercicioActivo ? seriePorEjercicio(entrenamientosFiltrados, ejercicioActivo.clave) : []
  ), [entrenamientosFiltrados, ejercicioActivo]);

  const conf = METRICAS[metrica];
  const valores = puntos.map(p => p[metrica] || 0);

  // Etiquetas espaciadas: sólo unas pocas llevan texto, el resto van vacías.
  const etiquetas = puntos.map((p, i) => {
    const paso = Math.max(1, Math.ceil(puntos.length / MAX_ETIQUETAS));
    if (i % paso !== 0 && i !== puntos.length - 1) return '';
    return new Date(p.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
  });

  const seleccionarRutina = (clave) => {
    setClaveRutinaSel(clave);
    setClaveEjercicioSel(null); // que elija el primero de la rutina nueva
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Progreso</Text>
          <Text style={styles.subtitle}>{conf.sub}</Text>
        </View>

        {gimnasiosConDatos.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Gimnasio</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <TouchableOpacity
                style={[styles.chip, gimnasioFiltro === null && styles.chipActive]}
                onPress={() => setGimnasioFiltro(null)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Ver todos los gimnasios"
                accessibilityState={{ selected: gimnasioFiltro === null }}
              >
                <Text style={[styles.chipText, gimnasioFiltro === null && styles.chipTextActive]}>Todos</Text>
              </TouchableOpacity>
              {gimnasiosConDatos.map(gym => (
                <TouchableOpacity
                  key={gym.id}
                  style={[styles.chip, gimnasioFiltro === gym.id && styles.chipActive]}
                  onPress={() => setGimnasioFiltro(gym.id)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`Filtrar por ${gym.nombre}`}
                  accessibilityState={{ selected: gimnasioFiltro === gym.id }}
                >
                  <Text style={[styles.chipText, gimnasioFiltro === gym.id && styles.chipTextActive]}>{gym.nombre}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {indice.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📈</Text>
            <Text style={styles.emptyText}>Sin datos aún</Text>
            <Text style={styles.emptyHint}>Completa entrenamientos para ver tu progreso</Text>
          </View>
        ) : (
          <>
            <Text style={styles.sectionLabel}>Rutina</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {indice.map(g => (
                <TouchableOpacity
                  key={g.clave}
                  style={[styles.chip, rutinaActiva?.clave === g.clave && styles.chipActive]}
                  onPress={() => seleccionarRutina(g.clave)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`Rutina ${g.nombre}`}
                  accessibilityState={{ selected: rutinaActiva?.clave === g.clave }}
                >
                  <Text style={[styles.chipText, rutinaActiva?.clave === g.clave && styles.chipTextActive]}>{g.nombre}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.sectionLabel}>Ejercicio</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(rutinaActiva?.ejercicios || []).map(ej => {
                const activo = ejercicioActivo?.clave === ej.clave;
                return (
                  <TouchableOpacity
                    key={ej.clave}
                    style={[styles.chip, activo && styles.chipActive]}
                    onPress={() => setClaveEjercicioSel(ej.clave)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`Ejercicio ${ej.nombre}`}
                    accessibilityState={{ selected: activo }}
                  >
                    {esCompuesto(ej.nombre) && !activo && <View style={styles.compoundDot} />}
                    <Text style={[styles.chipText, activo && styles.chipTextActive]}>{ej.nombre}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Peso máximo ignora las repeticiones: 3×10 con 60 kg pesa más en
                el entrenamiento real que 1×1 con 65, y el volumen sí lo refleja. */}
            <Text style={styles.sectionLabel}>Métrica</Text>
            <View style={styles.metricaRow}>
              {Object.entries(METRICAS).map(([k, m]) => (
                <TouchableOpacity
                  key={k}
                  style={[styles.chip, metrica === k && styles.chipActive]}
                  onPress={() => setMetrica(k)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`Medir por ${m.etiqueta}`}
                  accessibilityState={{ selected: metrica === k }}
                >
                  <Text style={[styles.chipText, metrica === k && styles.chipTextActive]}>{m.etiqueta}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {puntos.length >= 1 && (
              <View style={styles.chartCard}>
                <View style={styles.chartLabels}>
                  <Text style={styles.chartTitle}>{ejercicioActivo?.nombre}</Text>
                  <Text style={styles.chartSub}>{conf.sub}</Text>
                </View>
                <LineChart
                  data={{ labels: etiquetas, datasets: [{ data: valores }] }}
                  width={width - 40}
                  height={200}
                  chartConfig={{
                    backgroundColor: colors.primary,
                    backgroundGradientFrom: colors.primary,
                    backgroundGradientTo: '#7B6FFF',
                    color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                    propsForDots: { r: '5', strokeWidth: '2', stroke: colors.white },
                    propsForLabels: { fontSize: 10 },
                    decimalPlaces: conf.decimales,
                  }}
                  bezier
                  style={{ borderRadius: 0 }}
                />
              </View>
            )}

            {puntos.length > 0 && (
              <View style={styles.tableCard}>
                <Text style={styles.tableTitle}>Resumen</Text>
                <View style={[styles.tableRow, { paddingBottom: 4 }]}>
                  <Text style={[styles.tableHeader, { flex: 2 }]}>Fecha</Text>
                  <Text style={[styles.tableHeader, { width: 90, textAlign: 'center' }]}>{conf.etiqueta}</Text>
                  <Text style={[styles.tableHeader, { width: 60, textAlign: 'center' }]}>Series</Text>
                </View>
                {[...puntos].reverse().map((p, i) => (
                  <View key={p.fecha + i} style={[styles.tableRow, i % 2 === 0 && styles.tableRowEven]}>
                    <Text style={[styles.tableCell, { flex: 2 }]}>
                      {new Date(p.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })}
                    </Text>
                    <View style={{ width: 90, alignItems: 'center' }}>
                      <View style={styles.pesoChip}>
                        <Text style={styles.pesoChipText}>
                          {Math.round(p[metrica])}{conf.unidad}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.tableCell, { width: 60, textAlign: 'center' }]}>{p.totalSeries}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 40 },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 2 },
  sectionLabel: {
    paddingHorizontal: 20, marginTop: 16, marginBottom: 8,
    fontSize: 12, fontWeight: '700', color: colors.muted,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  chipRow: { paddingHorizontal: 20, gap: 8 },
  metricaRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 9,
    borderRadius: 20, backgroundColor: colors.card,
    borderWidth: 1.5, borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  chipTextActive: { color: colors.white },
  compoundDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  chartCard: {
    marginHorizontal: 20, backgroundColor: colors.primary,
    borderRadius: radius.lg, marginTop: 20, marginBottom: 16,
    overflow: 'hidden', ...shadow.md,
  },
  chartLabels: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10 },
  chartTitle: { fontSize: 16, fontWeight: '700', color: colors.white },
  chartSub: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  tableCard: {
    marginHorizontal: 20, backgroundColor: colors.card,
    borderRadius: radius.lg, padding: 16, ...shadow.sm,
  },
  tableTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 10 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: radius.sm },
  tableRowEven: { backgroundColor: colors.bg },
  tableHeader: { fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  tableCell: { fontSize: 13, color: colors.text },
  pesoChip: { backgroundColor: colors.primaryLight, borderRadius: 20, paddingVertical: 3, paddingHorizontal: 8 },
  pesoChipText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyEmoji: { fontSize: 60, marginBottom: 16 },
  emptyText: { fontSize: 20, fontWeight: '700', color: colors.text },
  emptyHint: { fontSize: 14, color: colors.muted, marginTop: 6, textAlign: 'center', paddingHorizontal: 40 },
});
