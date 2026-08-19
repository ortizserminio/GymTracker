import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, StatusBar, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LineChart } from 'react-native-chart-kit';
import { getEntrenamientos, getGimnasios } from '../storage';
import { colors, radius, shadow } from '../theme';

const { width } = Dimensions.get('window');

const COMPUESTOS = [
  'sentadilla', 'peso muerto', 'press de banca', 'press inclinado',
  'press plano', 'press decline', 'press militar', 'dominadas',
  'remo', 'fondos', 'hip thrust', 'prensa', 'jalón', 'jalon',
];

function esCompuesto(nombre) {
  const n = nombre.toLowerCase();
  return COMPUESTOS.some(c => n.includes(c));
}

export default function ProgresoScreen() {
  const [entrenamientos, setEntrenamientos] = useState([]);
  const [rutinaEjercicios, setRutinaEjercicios] = useState({});
  const [rutinaSeleccionada, setRutinaSeleccionada] = useState(null);
  const [ejercicioSeleccionado, setEjercicioSeleccionado] = useState(null);
  const [puntos, setPuntos] = useState([]);

  // Gym filter
  const [gimnasioFiltro, setGimnasioFiltro] = useState(null);
  const [gimnasiosConDatos, setGimnasiosConDatos] = useState([]);

  const cargar = useCallback(() => {
    async function fetchData() {
      const data = await getEntrenamientos();
      setEntrenamientos(data);

      // Compute gyms that have workouts
      const gymIds = [...new Set(data.filter(e => e.gimnasioId).map(e => e.gimnasioId))];
      const gymMap = {};
      data.forEach(e => {
        if (e.gimnasioId && e.gimnasioNombre) gymMap[e.gimnasioId] = e.gimnasioNombre;
      });
      setGimnasiosConDatos(gymIds.map(id => ({ id, nombre: gymMap[id] || id })));

      buildRutinaEjercicios(data, gimnasioFiltro);
    }
    fetchData();
  }, []);

  const buildRutinaEjercicios = (data, filtro) => {
    const filtrados = filtro ? data.filter(e => e.gimnasioId === filtro) : data;

    const map = {};
    filtrados.forEach(e => {
      if (!map[e.rutinaNombre]) map[e.rutinaNombre] = [];
      e.ejercicios.forEach(ej => {
        if (!map[e.rutinaNombre].includes(ej.nombre))
          map[e.rutinaNombre].push(ej.nombre);
      });
    });

    Object.keys(map).forEach(r => {
      map[r].sort((a, b) => {
        const aC = esCompuesto(a), bC = esCompuesto(b);
        if (aC && !bC) return -1;
        if (!aC && bC) return 1;
        return 0;
      });
    });

    setRutinaEjercicios(map);

    const rutinas = Object.keys(map);
    if (rutinas.length > 0) {
      setRutinaSeleccionada(rutinas[0]);
      if (map[rutinas[0]]?.length > 0)
        setEjercicioSeleccionado(map[rutinas[0]][0]);
    } else {
      setRutinaSeleccionada(null);
      setEjercicioSeleccionado(null);
    }
  };

  useFocusEffect(cargar);

  useEffect(() => {
    if (rutinaSeleccionada && rutinaEjercicios[rutinaSeleccionada]?.length > 0)
      setEjercicioSeleccionado(rutinaEjercicios[rutinaSeleccionada][0]);
  }, [rutinaSeleccionada]);

  useEffect(() => {
    if (!ejercicioSeleccionado) { setPuntos([]); return; }

    const entrenamientosFiltrados = gimnasioFiltro
      ? entrenamientos.filter(e => e.gimnasioId === gimnasioFiltro)
      : entrenamientos;

    const pts = entrenamientosFiltrados
      .filter(e => e.ejercicios.some(ej => ej.nombre === ejercicioSeleccionado))
      .map(e => {
        const ej = e.ejercicios.find(x => x.nombre === ejercicioSeleccionado);
        const pesos = ej.series.map(s => parseFloat(s.peso)).filter(v => !isNaN(v) && v > 0);
        const pesoMax = pesos.length > 0 ? Math.max(...pesos) : 0;
        return { fecha: e.fecha, pesoMax, totalSeries: ej.series.length };
      })
      .reverse();
    setPuntos(pts);
  }, [ejercicioSeleccionado, entrenamientos, gimnasioFiltro]);

  const aplicarFiltroGym = (gymId) => {
    setGimnasioFiltro(gymId);
    const filtrados = gymId ? entrenamientos.filter(e => e.gimnasioId === gymId) : entrenamientos;
    buildRutinaEjercicios(filtrados, gymId);
  };

  const rutinas = Object.keys(rutinaEjercicios);
  const ejerciciosDeRutina = rutinaSeleccionada ? (rutinaEjercicios[rutinaSeleccionada] || []) : [];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Progreso</Text>
          <Text style={styles.subtitle}>Evolución de tu peso máximo</Text>
        </View>

        {/* Gym filter */}
        {gimnasiosConDatos.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Gimnasio</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <TouchableOpacity
                style={[styles.chip, gimnasioFiltro === null && styles.chipActive]}
                onPress={() => aplicarFiltroGym(null)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, gimnasioFiltro === null && styles.chipTextActive]}>Todos</Text>
              </TouchableOpacity>
              {gimnasiosConDatos.map(gym => (
                <TouchableOpacity
                  key={gym.id}
                  style={[styles.chip, gimnasioFiltro === gym.id && styles.chipActive]}
                  onPress={() => aplicarFiltroGym(gym.id)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipText, gimnasioFiltro === gym.id && styles.chipTextActive]}>{gym.nombre}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {rutinas.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📈</Text>
            <Text style={styles.emptyText}>Sin datos aún</Text>
            <Text style={styles.emptyHint}>Completa entrenamientos para ver tu progreso</Text>
          </View>
        ) : (
          <>
            <Text style={styles.sectionLabel}>Rutina</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {rutinas.map(r => (
                <TouchableOpacity
                  key={r}
                  style={[styles.chip, rutinaSeleccionada === r && styles.chipActive]}
                  onPress={() => setRutinaSeleccionada(r)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipText, rutinaSeleccionada === r && styles.chipTextActive]}>{r}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.sectionLabel}>Ejercicio</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {ejerciciosDeRutina.map(ej => (
                <TouchableOpacity
                  key={ej}
                  style={[styles.chip, ejercicioSeleccionado === ej && styles.chipActive]}
                  onPress={() => setEjercicioSeleccionado(ej)}
                  activeOpacity={0.8}
                >
                  {esCompuesto(ej) && ejercicioSeleccionado !== ej && (
                    <View style={styles.compoundDot} />
                  )}
                  <Text style={[styles.chipText, ejercicioSeleccionado === ej && styles.chipTextActive]}>{ej}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {puntos.length >= 1 && (
              <View style={styles.chartCard}>
                <View style={styles.chartLabels}>
                  <Text style={styles.chartTitle}>{ejercicioSeleccionado}</Text>
                  <Text style={styles.chartSub}>Peso máximo por sesión (kg)</Text>
                </View>
                <LineChart
                  data={{
                    labels: puntos.map(p =>
                      new Date(p.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })
                    ),
                    datasets: [{ data: puntos.map(p => p.pesoMax || 0) }],
                  }}
                  width={width - 40}
                  height={200}
                  chartConfig={{
                    backgroundColor: colors.primary,
                    backgroundGradientFrom: colors.primary,
                    backgroundGradientTo: '#7B6FFF',
                    color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                    labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                    propsForDots: { r: '5', strokeWidth: '2', stroke: '#fff' },
                    propsForLabels: { fontSize: 10 },
                    decimalPlaces: 1,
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
                  <Text style={[styles.tableHeader, { width: 80, textAlign: 'center' }]}>Peso máx.</Text>
                  <Text style={[styles.tableHeader, { width: 60, textAlign: 'center' }]}>Series</Text>
                </View>
                {puntos.map((p, i) => (
                  <View key={i} style={[styles.tableRow, i % 2 === 0 && styles.tableRowEven]}>
                    <Text style={[styles.tableCell, { flex: 2 }]}>
                      {new Date(p.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })}
                    </Text>
                    <View style={{ width: 80, alignItems: 'center' }}>
                      <View style={styles.pesoChip}>
                        <Text style={styles.pesoChipText}>{p.pesoMax}kg</Text>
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
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 9,
    borderRadius: 20, backgroundColor: colors.card,
    borderWidth: 1.5, borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  chipTextActive: { color: colors.white },
  compoundDot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary,
  },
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
