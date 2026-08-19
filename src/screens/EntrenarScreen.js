import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, KeyboardAvoidingView, Platform, Modal, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getRutinas, saveEntrenamiento, crearId, getGimnasios, saveGimnasio, getEntrenamientos } from '../storage';
import { colors, radius, shadow } from '../theme';

export default function EntrenarScreen({ route, navigation }) {
  const { rutinaId } = route.params;
  const [rutina, setRutina] = useState(null);
  const [series, setSeries] = useState({});

  // Instante en que se abre la pantalla. Da a la sesión un intervalo real
  // (no un único punto) para poder cruzarla con el entreno del Apple Watch.
  const horaInicio = useRef(new Date().toISOString());

  // Previous session state: { ejercicioNombre: [{ peso, reps, nota }] }
  const [ultimaSesion, setUltimaSesion] = useState({});

  // Gym state
  const [gimnasios, setGimnasios] = useState([]);
  const [gimModal, setGimModal] = useState(true);
  const [gimnasioActual, setGimnasioActual] = useState(null);
  const [editandoGym, setEditandoGym] = useState(null);
  const [nombreGymEdit, setNombreGymEdit] = useState('');

  useEffect(() => {
    async function cargarDatos() {
      const rutinas = await getRutinas();
      const r = rutinas.find(x => x.id === rutinaId);
      if (r) {
        setRutina(r);
        // Load last session for each exercise
        const todos = await getEntrenamientos();
        const ultima = {};
        r.ejercicios.forEach(ej => {
          for (const e of todos) {
            const ejPrev = e.ejercicios.find(x => x.nombre === ej.nombre);
            if (ejPrev && ejPrev.series.length > 0) {
              ultima[ej.nombre] = ejPrev.series;
              break;
            }
          }
        });
        setUltimaSesion(ultima);
      }
      getGimnasios().then(setGimnasios);
    }
    cargarDatos();
  }, [rutinaId]);

  const agregarSerie = (ejId) => {
    setSeries(prev => ({
      ...prev,
      [ejId]: [...(prev[ejId] || []), { peso: '', reps: '', nota: '' }],
    }));
  };

  const actualizarSerie = (ejId, idx, campo, valor) => {
    setSeries(prev => {
      const copia = [...(prev[ejId] || [])];
      copia[idx] = { ...copia[idx], [campo]: valor };
      return { ...prev, [ejId]: copia };
    });
  };

  const eliminarSerie = (ejId, idx) => {
    setSeries(prev => {
      const copia = [...(prev[ejId] || [])];
      copia.splice(idx, 1);
      return { ...prev, [ejId]: copia };
    });
  };

  const guardar = async () => {
    const entrenamiento = {
      id: crearId(),
      rutinaId: rutina.id,
      rutinaNombre: rutina.nombre,
      fecha: new Date().toISOString(),
      horaInicio: horaInicio.current,
      horaFin: new Date().toISOString(),
      gimnasioId: gimnasioActual?.id || null,
      gimnasioNombre: gimnasioActual?.nombre || null,
      ejercicios: rutina.ejercicios.map(ej => ({
        id: ej.id,
        nombre: ej.nombre,
        series: series[ej.id] || [],
      })),
    };
    await saveEntrenamiento(entrenamiento);
    Alert.alert('¡Listo!', '¡Entrenamiento guardado correctamente!', [
      { text: 'Genial', onPress: () => navigation.goBack() },
    ]);
  };

  const seleccionarGimnasio = (gym) => {
    setGimnasioActual(gym);
    setGimModal(false);
    setEditandoGym(null);
    setNombreGymEdit('');
  };

  const iniciarEdicionGym = (gym) => {
    setEditandoGym(gym);
    setNombreGymEdit(gym.nombre);
  };

  const guardarNombreGym = async () => {
    if (!editandoGym) return;
    const n = nombreGymEdit.trim();
    if (!n) return;
    const actualizado = { ...editandoGym, nombre: n };
    await saveGimnasio(actualizado);
    const lista = await getGimnasios();
    setGimnasios(lista);
    if (gimnasioActual?.id === editandoGym.id) {
      setGimnasioActual(actualizado);
    }
    setEditandoGym(null);
    setNombreGymEdit('');
  };

  const agregarGimnasio = async () => {
    const nuevo = { id: crearId(), nombre: '' };
    setEditandoGym(nuevo);
    setNombreGymEdit('');
  };

  const confirmarNuevoGym = async () => {
    if (!editandoGym) return;
    const n = nombreGymEdit.trim();
    if (!n) return;
    const nuevo = { ...editandoGym, nombre: n };
    await saveGimnasio(nuevo);
    const lista = await getGimnasios();
    setGimnasios(lista);
    setEditandoGym(null);
    setNombreGymEdit('');
  };

  const isNewGym = editandoGym && !gimnasios.find(g => g.id === editandoGym.id);

  const getColorSerie = (serieActual, seriePrev) => {
    const pesoA = parseFloat(serieActual.peso) || 0;
    const repsA = parseFloat(serieActual.reps) || 0;
    if (!seriePrev || (pesoA === 0 && repsA === 0)) return null;
    const pesoP = parseFloat(seriePrev.peso) || 0;
    const repsP = parseFloat(seriePrev.reps) || 0;
    const volActual = pesoA * repsA;
    const volPrev = pesoP * repsP;
    if (volPrev === 0) return null;
    const ratio = volActual / volPrev;
    if (ratio >= 1) return 'green';
    if (ratio >= 0.9) return 'yellow';
    return 'red';
  };

  if (!rutina) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.headerCard}>
            <Text style={styles.headerEmoji}>🏋️</Text>
            <View>
              <Text style={styles.headerTitle}>{rutina.nombre}</Text>
              <Text style={styles.headerSub}>{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
            </View>
          </View>

          {/* Gym chip */}
          <View style={styles.gymChipRow}>
            {gimnasioActual ? (
              <>
                <View style={styles.gymChip}>
                  <Text style={styles.gymChipText}>🏢 {gimnasioActual.nombre}</Text>
                </View>
                <TouchableOpacity style={styles.gymChangeBtn} onPress={() => setGimModal(true)} activeOpacity={0.8}>
                  <Text style={styles.gymChangeBtnText}>Cambiar</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity style={styles.gymSelectBtn} onPress={() => setGimModal(true)} activeOpacity={0.8}>
                <Text style={styles.gymSelectBtnText}>🏢 Seleccionar gimnasio</Text>
              </TouchableOpacity>
            )}
          </View>

          {rutina.ejercicios.map(ej => {
            const seriesEj = series[ej.id] || [];
            const prevSeries = ultimaSesion[ej.nombre] || [];
            return (
              <View key={ej.id} style={styles.ejercicioCard}>
                <View style={styles.ejercicioHeader}>
                  <Text style={styles.ejercicioNombre}>{ej.nombre}</Text>
                  <View style={styles.seriesBadge}>
                    <Text style={styles.seriesBadgeText}>{seriesEj.length} series</Text>
                  </View>
                </View>

                {/* Previous session reference */}
                {prevSeries.length > 0 && (
                  <View style={styles.prevSesionRow}>
                    <Text style={styles.prevSesionLabel}>Últ. sesión →</Text>
                    <View style={styles.prevSesionSeries}>
                      {prevSeries.map((ps, i) => (
                        <View key={i} style={styles.prevSeriePill}>
                          <Text style={styles.prevSerieText}>
                            {ps.peso ? `${ps.peso}kg` : '—'} × {ps.reps || '—'}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {seriesEj.length > 0 && (
                  <View style={styles.tableHeader}>
                    <Text style={[styles.tableHeaderText, { width: 72 }]}>Peso (kg)</Text>
                    <Text style={[styles.tableHeaderText, { width: 60 }]}>Reps</Text>
                    <Text style={[styles.tableHeaderText, { flex: 1 }]}>Nota</Text>
                  </View>
                )}

                {seriesEj.map((s, idx) => {
                  const color = getColorSerie(s, prevSeries[idx]);
                  const badgeBg = color === 'green' ? '#22C55E' : color === 'yellow' ? '#F59E0B' : color === 'red' ? colors.danger : colors.primaryLight;
                  const badgeColor = color ? colors.white : colors.primary;
                  return (
                    <View key={idx} style={[styles.serieRow, color && styles.serieRowColored]}>
                      <View style={[styles.serieNum, { backgroundColor: badgeBg }]}>
                        <Text style={[styles.serieNumText, { color: badgeColor }]}>{idx + 1}</Text>
                      </View>
                      <TextInput
                        style={[styles.serieInput, { width: 60 }]}
                        value={s.peso}
                        onChangeText={v => actualizarSerie(ej.id, idx, 'peso', v)}
                        placeholder={prevSeries[idx]?.peso || '0'}
                        placeholderTextColor={colors.muted}
                        keyboardType="decimal-pad"
                      />
                      <TextInput
                        style={[styles.serieInput, { width: 50 }]}
                        value={s.reps}
                        onChangeText={v => actualizarSerie(ej.id, idx, 'reps', v)}
                        placeholder={prevSeries[idx]?.reps || '0'}
                        placeholderTextColor={colors.muted}
                        keyboardType="number-pad"
                      />
                      <TextInput
                        style={[styles.serieInput, { flex: 1 }]}
                        value={s.nota}
                        onChangeText={v => actualizarSerie(ej.id, idx, 'nota', v)}
                        placeholder="nota..."
                        placeholderTextColor={colors.muted}
                      />
                      <TouchableOpacity style={styles.deleteSerieBtn} onPress={() => eliminarSerie(ej.id, idx)}>
                        <Text style={styles.deleteSerieTxt}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}

                <TouchableOpacity style={styles.addSerieBtn} onPress={() => agregarSerie(ej.id)} activeOpacity={0.8}>
                  <Text style={styles.addSerieTxt}>+ Añadir serie</Text>
                </TouchableOpacity>
              </View>
            );
          })}

          <TouchableOpacity style={styles.saveBtn} onPress={guardar} activeOpacity={0.85}>
            <Text style={styles.saveBtnText}>💾  Guardar entrenamiento</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Gym selector modal */}
      <Modal visible={gimModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>¿En qué gimnasio entrenas?</Text>

            {gimnasios.map(gym => (
              <View key={gym.id} style={styles.gymRow}>
                {editandoGym?.id === gym.id ? (
                  <>
                    <TextInput
                      style={styles.gymEditInput}
                      value={nombreGymEdit}
                      onChangeText={setNombreGymEdit}
                      autoFocus
                      selectTextOnFocus
                    />
                    <TouchableOpacity style={styles.gymConfirmBtn} onPress={guardarNombreGym}>
                      <Text style={styles.gymConfirmTxt}>✓</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <TouchableOpacity style={styles.gymNameBtn} onPress={() => seleccionarGimnasio(gym)} activeOpacity={0.75}>
                      <Text style={styles.gymNameTxt}>{gym.nombre}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.gymEditBtn} onPress={() => iniciarEdicionGym(gym)} activeOpacity={0.8}>
                      <Text style={{ fontSize: 18 }}>✏️</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            ))}

            {editandoGym && isNewGym && (
              <View style={styles.gymRow}>
                <TextInput
                  style={styles.gymEditInput}
                  value={nombreGymEdit}
                  onChangeText={setNombreGymEdit}
                  autoFocus
                  placeholder="Nombre del gimnasio..."
                  placeholderTextColor={colors.muted}
                />
                <TouchableOpacity style={styles.gymConfirmBtn} onPress={confirmarNuevoGym}>
                  <Text style={styles.gymConfirmTxt}>✓</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={styles.gymAddBtn} onPress={agregarGimnasio} activeOpacity={0.8}>
              <Text style={styles.gymAddBtnText}>＋ Añadir gimnasio</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setGimModal(false)}>
              <Text style={styles.modalBtnCancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  headerCard: {
    backgroundColor: colors.primary, borderRadius: radius.lg,
    padding: 20, flexDirection: 'row', alignItems: 'center', gap: 14,
    marginBottom: 12, ...shadow.md,
  },
  headerEmoji: { fontSize: 36 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.white },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 2, textTransform: 'capitalize' },
  // Gym chip
  gymChipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  gymChip: {
    backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1.5, borderColor: colors.border, ...shadow.sm,
  },
  gymChipText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  gymChangeBtn: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    backgroundColor: colors.primaryLight, borderWidth: 1.5, borderColor: colors.primary,
  },
  gymChangeBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  gymSelectBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, ...shadow.sm,
  },
  gymSelectBtnText: { color: colors.muted, fontWeight: '600', fontSize: 13 },
  // Exercise cards
  ejercicioCard: {
    backgroundColor: colors.card, borderRadius: radius.lg,
    padding: 16, marginBottom: 16, ...shadow.sm,
  },
  ejercicioHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  ejercicioNombre: { fontSize: 16, fontWeight: '700', color: colors.text, flex: 1 },
  seriesBadge: { backgroundColor: colors.primaryLight, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  seriesBadgeText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  tableHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: 36, marginBottom: 6, gap: 8 },
  tableHeaderText: { fontSize: 11, color: colors.muted, fontWeight: '600', textTransform: 'uppercase' },
  // Previous session
  prevSesionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' },
  prevSesionLabel: { fontSize: 11, color: colors.muted, fontWeight: '700', textTransform: 'uppercase' },
  prevSesionSeries: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  prevSeriePill: { backgroundColor: colors.bg, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: colors.border },
  prevSerieText: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  serieRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  serieRowColored: { borderRadius: radius.sm, paddingHorizontal: 2 },
  serieNum: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  serieNumText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  serieInput: {
    backgroundColor: colors.bg, borderRadius: radius.sm,
    paddingHorizontal: 10, paddingVertical: 10, fontSize: 15,
    color: colors.text, textAlign: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  deleteSerieBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: colors.dangerLight, alignItems: 'center', justifyContent: 'center',
  },
  deleteSerieTxt: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  addSerieBtn: {
    marginTop: 4, borderWidth: 2, borderColor: colors.primary,
    borderStyle: 'dashed', borderRadius: radius.md,
    paddingVertical: 10, alignItems: 'center',
  },
  addSerieTxt: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  saveBtn: {
    backgroundColor: colors.primary, borderRadius: radius.lg,
    paddingVertical: 18, alignItems: 'center', marginTop: 8, ...shadow.md,
  },
  saveBtnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 24, width: '85%' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1A1A1A', marginBottom: 16 },
  modalBtnCancel: { marginTop: 8, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#EEEEEE', alignItems: 'center' },
  modalBtnCancelText: { color: '#888', fontWeight: '600' },
  // Gym list rows in modal
  gymRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  gymNameBtn: { flex: 1, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: colors.bg, borderRadius: radius.md },
  gymNameTxt: { fontSize: 15, fontWeight: '600', color: colors.text },
  gymEditBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  gymEditInput: {
    flex: 1, borderWidth: 1.5, borderColor: colors.primary, borderRadius: radius.md,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text,
  },
  gymConfirmBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  gymConfirmTxt: { color: '#fff', fontWeight: '700', fontSize: 18 },
  gymAddBtn: {
    marginTop: 4, borderWidth: 1.5, borderColor: colors.primary,
    borderStyle: 'dashed', borderRadius: radius.md,
    paddingVertical: 12, alignItems: 'center',
  },
  gymAddBtnText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
