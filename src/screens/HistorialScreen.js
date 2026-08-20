import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, ScrollView, TextInput,
  StyleSheet, StatusBar, Dimensions, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Swipeable } from 'react-native-gesture-handler';
import { getEntrenamientos, deleteEntrenamiento, contarDatosDemo, borrarDatosDemo } from '../storage';
import { getSalud, buscarSalud, formatearDuracion } from '../salud';
import { colors, radius, shadow } from '../theme';

const { width } = Dimensions.get('window');
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function isSameDay(d1, d2) {
  return d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();
}

function buildCalendarDays(year, month) {
  const firstDay = new Date(year, month, 1);
  // Monday=0 ... Sunday=6
  let startDow = firstDay.getDay(); // 0=Sun
  startDow = startDow === 0 ? 6 : startDow - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

function CalendarioView({ entrenamientos }) {
  const now = new Date();
  const [año, setAño] = useState(now.getFullYear());
  const [mes, setMes] = useState(now.getMonth());
  const [diaSeleccionado, setDiaSeleccionado] = useState(null);

  const cells = buildCalendarDays(año, mes);

  const entrenamientosPorDia = {};
  entrenamientos.forEach(e => {
    const d = new Date(e.fecha);
    if (d.getFullYear() === año && d.getMonth() === mes) {
      const key = d.getDate();
      if (!entrenamientosPorDia[key]) entrenamientosPorDia[key] = [];
      entrenamientosPorDia[key].push(e);
    }
  });

  const irMesAnterior = () => {
    if (mes === 0) { setAño(a => a - 1); setMes(11); }
    else setMes(m => m - 1);
    setDiaSeleccionado(null);
  };
  const irMesSiguiente = () => {
    if (mes === 11) { setAño(a => a + 1); setMes(0); }
    else setMes(m => m + 1);
    setDiaSeleccionado(null);
  };

  const seleccionarDia = (dia) => {
    if (!dia || !entrenamientosPorDia[dia]) return;
    setDiaSeleccionado(prev => prev === dia ? null : dia);
  };

  const hoy = new Date();
  const isHoy = (dia) => dia && isSameDay(new Date(año, mes, dia), hoy);
  const tieneEntrenamiento = (dia) => dia && !!entrenamientosPorDia[dia];
  const estaSeleccionado = (dia) => dia === diaSeleccionado;

  const entsDiaSeleccionado = diaSeleccionado ? (entrenamientosPorDia[diaSeleccionado] || []) : [];
  const totalSeries = (e) => e.ejercicios.reduce((sum, ej) => sum + ej.series.length, 0);

  const daySize = Math.floor((width - 40 - 12) / 7);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Month navigation */}
      <View style={styles.calNavRow}>
        <TouchableOpacity style={styles.calNavBtn} onPress={irMesAnterior} activeOpacity={0.7}>
          <Text style={styles.calNavArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.calMesTitle}>{MESES[mes]} {año}</Text>
        <TouchableOpacity style={styles.calNavBtn} onPress={irMesSiguiente} activeOpacity={0.7}>
          <Text style={styles.calNavArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Calendar card */}
      <View style={styles.calCard}>
        {/* Day headers */}
        <View style={styles.calDayHeaders}>
          {DIAS.map(d => (
            <View key={d} style={[styles.calDayHeader, { width: daySize }]}>
              <Text style={styles.calDayHeaderText}>{d}</Text>
            </View>
          ))}
        </View>

        {/* Day cells */}
        <View style={styles.calGrid}>
          {cells.map((dia, i) => {
            const tieneE = tieneEntrenamiento(dia);
            const selec = estaSeleccionado(dia);
            const esHoy = isHoy(dia);
            return (
              <TouchableOpacity
                key={i}
                style={[
                  styles.calCell,
                  { width: daySize, height: daySize },
                  selec && styles.calCellSelected,
                  !selec && esHoy && styles.calCellHoy,
                ]}
                onPress={() => seleccionarDia(dia)}
                activeOpacity={tieneE ? 0.7 : 1}
                disabled={!tieneE && !dia}
              >
                {dia ? (
                  <>
                    <Text style={[
                      styles.calCellText,
                      tieneE && styles.calCellTextActive,
                      selec && styles.calCellTextSelected,
                      esHoy && !selec && styles.calCellTextHoy,
                    ]}>
                      {dia}
                    </Text>
                    {tieneE && !selec && (
                      <View style={styles.calDot} />
                    )}
                  </>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Legend */}
        <View style={styles.calLegend}>
          <View style={styles.calLegendItem}>
            <View style={styles.calDot} />
            <Text style={styles.calLegendText}>Entrenamiento</Text>
          </View>
          <Text style={styles.calLegendCount}>
            {Object.keys(entrenamientosPorDia).length} días este mes
          </Text>
        </View>
      </View>

      {/* Selected day detail */}
      {diaSeleccionado && entsDiaSeleccionado.map(e => (
        <View key={e.id} style={styles.calDetalleCard}>
          <View style={styles.calDetalleHeader}>
            <View style={styles.calDetalleIconBox}>
              <Text style={{ fontSize: 20 }}>🏋️</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.calDetalleTitle}>{e.rutinaNombre}</Text>
              {e.gimnasioNombre && (
                <Text style={styles.calDetalleGym}>🏢 {e.gimnasioNombre}</Text>
              )}
              <View style={styles.statsRow}>
                <View style={styles.statChip}>
                  <Text style={styles.statText}>{e.ejercicios.length} ejercicios</Text>
                </View>
                <View style={styles.statChip}>
                  <Text style={styles.statText}>{totalSeries(e)} series</Text>
                </View>
              </View>
            </View>
          </View>
          <View style={styles.separator} />
          {e.ejercicios.map(ej => (
            <View key={ej.id} style={styles.ejercicioBloque}>
              <Text style={styles.ejercicioNombre}>{ej.nombre}</Text>
              {ej.series.length === 0
                ? <Text style={styles.sinSeries}>Sin series</Text>
                : ej.series.map((s, i) => (
                  <Text key={i} style={styles.serieTexto}>
                    Serie {i + 1}: {s.peso ? `${s.peso}kg` : '—'} × {s.reps || '—'}{s.nota ? ` · ${s.nota}` : ''}
                  </Text>
                ))}
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

// Métricas del Apple Watch asociadas a una sesión, si se encontró pareja.
function ChipsSalud({ workout }) {
  if (!workout) return null;
  const dur = formatearDuracion(workout.duracionSeg);
  return (
    <>
      {dur && (
        <View style={[styles.statChip, styles.statChipSalud]}>
          <Text style={[styles.statText, styles.statTextSalud]}>⏱ {dur}</Text>
        </View>
      )}
      {workout.kcal !== null && (
        <View style={[styles.statChip, styles.statChipSalud]}>
          <Text style={[styles.statText, styles.statTextSalud]}>🔥 {Math.round(workout.kcal)} kcal</Text>
        </View>
      )}
      {workout.fcMedia !== null && (
        <View style={[styles.statChip, styles.statChipSalud]}>
          <Text style={[styles.statText, styles.statTextSalud]}>❤️ {Math.round(workout.fcMedia)} ppm</Text>
        </View>
      )}
    </>
  );
}

export default function HistorialScreen() {
  const navigation = useNavigation();
  const [entrenamientos, setEntrenamientos] = useState([]);
  const [salud, setSalud] = useState([]);
  const [expandido, setExpandido] = useState(null);
  const [vista, setVista] = useState('lista'); // 'lista' | 'calendario'
  const [busqueda, setBusqueda] = useState('');
  const [demo, setDemo] = useState({ rutinas: 0, entrenamientos: 0 });

  const cargar = useCallback(() => {
    async function fetchData() {
      const [data, dataSalud, conteoDemo] = await Promise.all([
        getEntrenamientos(), getSalud(), contarDatosDemo(),
      ]);
      setEntrenamientos(data);
      setSalud(dataSalud);
      setDemo(conteoDemo);
    }
    fetchData();
  }, []);

  useFocusEffect(cargar);

  const toggleExpandir = (id) => setExpandido(prev => prev === id ? null : id);
  const totalSeries = (e) => e.ejercicios.reduce((sum, ej) => sum + ej.series.length, 0);

  // Busca por rutina, gimnasio, ejercicio y por las notas de cada serie, que es
  // donde suele estar el "aquel día que…".
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return entrenamientos;
    return entrenamientos.filter(e => {
      if (e.rutinaNombre?.toLowerCase().includes(q)) return true;
      if (e.gimnasioNombre?.toLowerCase().includes(q)) return true;
      return (e.ejercicios || []).some(ej =>
        ej.nombre?.toLowerCase().includes(q) ||
        (ej.series || []).some(s => s.nota?.toLowerCase().includes(q))
      );
    });
  }, [entrenamientos, busqueda]);

  const limpiarDemo = () => {
    Alert.alert(
      'Borrar datos de ejemplo',
      `Se eliminarán ${demo.entrenamientos} entrenamientos de muestra. Tus datos reales se conservan.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar', style: 'destructive',
          onPress: async () => { await borrarDatosDemo(); cargar(); },
        },
      ]
    );
  };

  const editar = (item) => {
    navigation.navigate('RutinasTab', {
      screen: 'Entrenar',
      params: { rutinaId: item.rutinaId, entrenamientoId: item.id },
    });
  };

  const borrar = (item) => {
    const fecha = new Date(item.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
    Alert.alert(
      'Eliminar entrenamiento',
      `¿Eliminar la sesión de ${item.rutinaNombre} del ${fecha}? No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
          onPress: async () => { await deleteEntrenamiento(item.id); cargar(); },
        },
      ]
    );
  };
  const formatFecha = (fecha) =>
    new Date(fecha).toLocaleDateString('es-ES', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });

  const renderItem = ({ item }) => {
    const abierto = expandido === item.id;
    const ts = totalSeries(item);
    const workoutSalud = buscarSalud(item, salud);
    return (
      <Swipeable
        renderLeftActions={() => (
          <TouchableOpacity
            style={styles.editAction}
            onPress={() => editar(item)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Editar entrenamiento de ${item.rutinaNombre}`}
          >
            <Text style={{ fontSize: 20 }}>✏️</Text>
          </TouchableOpacity>
        )}
        renderRightActions={() => (
          <TouchableOpacity
            style={styles.deleteAction}
            onPress={() => borrar(item)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Eliminar entrenamiento de ${item.rutinaNombre}`}
          >
            <Text style={{ fontSize: 20 }}>🗑️</Text>
          </TouchableOpacity>
        )}
      >
      <TouchableOpacity
        style={[styles.card, abierto && styles.cardOpen]}
        onPress={() => toggleExpandir(item.id)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`${item.rutinaNombre}, ${formatFecha(item.fecha)}, ${ts} series`}
        accessibilityHint="Desliza a la derecha para editar, a la izquierda para eliminar"
        accessibilityState={{ expanded: abierto }}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardLeft}>
            <View style={styles.iconBox}>
              <Text style={styles.iconEmoji}>🏋️</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.rutinaNombre}</Text>
              <Text style={styles.cardFecha} numberOfLines={1}>{formatFecha(item.fecha)}</Text>
              <View style={styles.statsRow}>
                <View style={styles.statChip}>
                  <Text style={styles.statText}>💪 {item.ejercicios.length} ejercicios</Text>
                </View>
                <View style={styles.statChip}>
                  <Text style={styles.statText}>🔁 {ts} series</Text>
                </View>
                <ChipsSalud workout={workoutSalud} />
              </View>
            </View>
          </View>
          <Text style={[styles.chevron, abierto && styles.chevronOpen]}>›</Text>
        </View>

        {abierto && (
          <View style={styles.detalle}>
            <View style={styles.separator} />
            {item.ejercicios.map(ej => (
              <View key={ej.id} style={styles.ejercicioBloque}>
                <Text style={styles.ejercicioNombre}>{ej.nombre}</Text>
                {ej.series.length === 0
                  ? <Text style={styles.sinSeries}>Sin series registradas</Text>
                  : ej.series.map((s, i) => (
                    <Text key={i} style={styles.serieTexto}>
                      Serie {i + 1}: {s.peso ? `${s.peso}kg` : '—'} × {s.reps || '—'}{s.nota ? ` · ${s.nota}` : ''}
                    </Text>
                  ))}
              </View>
            ))}
          </View>
        )}
      </TouchableOpacity>
      </Swipeable>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Historial</Text>
          <Text style={styles.subtitle}>{entrenamientos.length} entrenamiento{entrenamientos.length !== 1 ? 's' : ''}</Text>
        </View>
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, vista === 'lista' && styles.toggleBtnActive]}
            onPress={() => setVista('lista')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Ver como lista"
            accessibilityState={{ selected: vista === 'lista' }}
          >
            <Text style={[styles.toggleBtnText, vista === 'lista' && styles.toggleBtnTextActive]}>☰</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, vista === 'calendario' && styles.toggleBtnActive]}
            onPress={() => setVista('calendario')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Ver como calendario"
            accessibilityState={{ selected: vista === 'calendario' }}
          >
            <Text style={[styles.toggleBtnText, vista === 'calendario' && styles.toggleBtnTextActive]}>▦</Text>
          </TouchableOpacity>
        </View>
      </View>

      {vista === 'calendario' ? (
        <View style={{ flex: 1, paddingHorizontal: 20 }}>
          <CalendarioView entrenamientos={entrenamientos} />
        </View>
      ) : (
        <>
          {demo.entrenamientos > 0 && (
            <View style={styles.demoBanner}>
              <Text style={styles.demoTexto}>
                Tienes {demo.entrenamientos} entrenamientos de ejemplo mezclados con los tuyos.
              </Text>
              <TouchableOpacity
                style={styles.demoBtn}
                onPress={limpiarDemo}
                accessibilityRole="button"
                accessibilityLabel="Borrar los datos de ejemplo"
              >
                <Text style={styles.demoBtnTxt}>Borrar</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.buscadorRow}>
            <TextInput
              style={styles.buscador}
              value={busqueda}
              onChangeText={setBusqueda}
              placeholder="Buscar rutina, ejercicio o nota..."
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              clearButtonMode="while-editing"
              accessibilityLabel="Buscar en el historial"
            />
          </View>
          <FlatList
            data={filtrados}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyEmoji}>{busqueda ? '🔍' : '📅'}</Text>
                <Text style={styles.emptyText}>
                  {busqueda ? 'Sin resultados' : 'Sin entrenamientos aún'}
                </Text>
                <Text style={styles.emptyHint}>
                  {busqueda ? `Nada coincide con "${busqueda}"` : 'Completa tu primer entrenamiento'}
                </Text>
              </View>
            }
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 2 },
  toggleRow: { flexDirection: 'row', gap: 6 },
  toggleBtn: {
    width: 38, height: 38, borderRadius: radius.sm,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.border,
  },
  toggleBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  demoBanner: {
    marginHorizontal: 20, marginBottom: 12, padding: 14,
    backgroundColor: colors.primaryLight, borderRadius: radius.md,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  demoTexto: { flex: 1, fontSize: 13, color: colors.primaryDark, fontWeight: '600' },
  demoBtn: {
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: colors.primary, borderRadius: 20,
  },
  demoBtnTxt: { color: colors.white, fontWeight: '700', fontSize: 13 },
  buscadorRow: { paddingHorizontal: 20, marginBottom: 12 },
  buscador: {
    backgroundColor: colors.card, borderRadius: radius.md,
    paddingHorizontal: 16, paddingVertical: 12, fontSize: 15,
    color: colors.text, ...shadow.sm,
  },
  editAction: {
    backgroundColor: colors.info, width: 70, height: '100%',
    alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.lg, marginBottom: 12,
  },
  deleteAction: {
    backgroundColor: colors.danger, width: 70, height: '100%',
    alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.lg, marginBottom: 12,
  },
  toggleBtnText: { fontSize: 16, color: colors.muted },
  toggleBtnTextActive: { color: colors.white },

  // List view
  list: { paddingHorizontal: 20, paddingBottom: 40 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, marginBottom: 12, ...shadow.sm },
  cardOpen: { borderWidth: 1.5, borderColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.15 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  cardLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1 },
  iconBox: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  iconEmoji: { fontSize: 22 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardFecha: { fontSize: 12, color: colors.muted, marginTop: 2, textTransform: 'capitalize' },
  statsRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  statChip: { backgroundColor: colors.bg, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  statText: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  // Tinte violeta para distinguir de un vistazo lo que viene de Salud
  // de lo que has tecleado tú en la app.
  statChipSalud: { backgroundColor: colors.primaryLight },
  statTextSalud: { color: colors.primary },
  chevron: { fontSize: 24, color: colors.muted, fontWeight: '300', marginTop: 2 },
  chevronOpen: { transform: [{ rotate: '90deg' }], color: colors.primary },
  detalle: { marginTop: 4 },
  separator: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  ejercicioBloque: { marginBottom: 12 },
  ejercicioNombre: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 4 },
  sinSeries: { fontSize: 12, color: colors.muted, fontStyle: 'italic' },
  serieTexto: { fontSize: 13, color: colors.muted, marginLeft: 8, marginTop: 2 },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyEmoji: { fontSize: 60, marginBottom: 16 },
  emptyText: { fontSize: 20, fontWeight: '700', color: colors.text },
  emptyHint: { fontSize: 14, color: colors.muted, marginTop: 6 },

  // Calendar view
  calNavRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  calNavBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  calNavArrow: { fontSize: 24, color: colors.primary, fontWeight: '600', lineHeight: 28 },
  calMesTitle: { fontSize: 18, fontWeight: '800', color: colors.text, textTransform: 'capitalize' },
  calCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, marginBottom: 16, ...shadow.sm },
  calDayHeaders: { flexDirection: 'row', marginBottom: 4 },
  calDayHeader: { alignItems: 'center', paddingVertical: 6 },
  calDayHeaderText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: {
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 999, marginVertical: 2,
  },
  calCellSelected: { backgroundColor: colors.primary },
  calCellHoy: { backgroundColor: colors.primaryLight },
  calCellText: { fontSize: 14, color: colors.text, fontWeight: '500' },
  calCellTextActive: { fontWeight: '700', color: colors.primary },
  calCellTextSelected: { color: colors.white, fontWeight: '700' },
  calCellTextHoy: { color: colors.primary, fontWeight: '700' },
  calDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 1 },
  calLegend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  calLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  calLegendText: { fontSize: 12, color: colors.muted },
  calLegendCount: { fontSize: 12, color: colors.muted, fontWeight: '600' },

  // Calendar detail card
  calDetalleCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, marginBottom: 12, borderWidth: 1.5, borderColor: colors.primary, ...shadow.sm },
  calDetalleHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 4 },
  calDetalleIconBox: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  calDetalleTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  calDetalleGym: { fontSize: 12, color: colors.muted, marginTop: 2 },
});
