import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getRutinas, saveEntrenamiento, updateEntrenamiento, crearId,
  getGimnasios, saveGimnasio, getEntrenamientos,
  getBorrador, saveBorrador, deleteBorrador,
  getUltimoGimnasio, setUltimoGimnasio,
} from '../storage';
import { buscarEnSesion } from '../ejercicios';
import { colors, radius, shadow } from '../theme';

const serieVacia = () => ({ peso: '', reps: '', nota: '' });

export default function EntrenarScreen({ route, navigation }) {
  const { rutinaId, entrenamientoId } = route.params;
  const editando = !!entrenamientoId;

  const [rutina, setRutina] = useState(null);
  const [series, setSeries] = useState({});
  const [cargado, setCargado] = useState(false);

  // Sesión anterior por ejercicio, para la referencia "Últ. sesión →".
  const [ultimaSesion, setUltimaSesion] = useState({});

  const [gimnasios, setGimnasios] = useState([]);
  const [gimModal, setGimModal] = useState(false);
  const [gimnasioActual, setGimnasioActual] = useState(null);
  const [editandoGym, setEditandoGym] = useState(null);
  const [nombreGymEdit, setNombreGymEdit] = useState('');

  const horaInicio = useRef(new Date().toISOString());
  const guardadoRef = useRef(false);

  useEffect(() => {
    let vivo = true;

    async function cargarDatos() {
      const [rutinas, todos, gyms] = await Promise.all([
        getRutinas(), getEntrenamientos(), getGimnasios(),
      ]);
      if (!vivo) return;

      const r = rutinas.find(x => x.id === rutinaId);
      if (!r) { setCargado(true); return; }
      setRutina(r);
      setGimnasios(gyms);

      const original = editando ? todos.find(e => e.id === entrenamientoId) : null;

      // La referencia de la última sesión no debe incluir la que estás
      // editando: se compararía consigo misma.
      const anteriores = todos.filter(e => e.id !== entrenamientoId);
      const ultima = {};
      r.ejercicios.forEach(ej => {
        for (const e of anteriores) {
          const ejPrev = buscarEnSesion(e, ej);
          if (ejPrev && ejPrev.series.length > 0) {
            ultima[ej.id] = ejPrev.series;
            break;
          }
        }
      });
      setUltimaSesion(ultima);

      if (original) {
        // Modo edición: precargar lo que ya se guardó.
        const previas = {};
        original.ejercicios.forEach(ej => { previas[ej.id] = ej.series || []; });
        setSeries(previas);
        horaInicio.current = original.horaInicio || original.fecha;
        if (original.gimnasioId) {
          setGimnasioActual({ id: original.gimnasioId, nombre: original.gimnasioNombre });
        }
      } else {
        // Sesión nueva: recuperar borrador si lo hay.
        const borrador = await getBorrador(rutinaId);
        if (!vivo) return;
        if (borrador?.series && Object.keys(borrador.series).length > 0) {
          setSeries(borrador.series);
          if (borrador.horaInicio) horaInicio.current = borrador.horaInicio;
          if (borrador.gimnasio) setGimnasioActual(borrador.gimnasio);
          Alert.alert(
            'Entrenamiento recuperado',
            'Hemos restaurado lo que tenías a medias en esta rutina.'
          );
        } else {
          // Sin borrador: proponer el último gimnasio usado en vez de
          // interrumpir con el selector cada vez.
          const ultimoGym = await getUltimoGimnasio();
          if (!vivo) return;
          if (ultimoGym) setGimnasioActual(ultimoGym);
          else setGimModal(true);
        }
      }
      setCargado(true);
    }

    cargarDatos();
    return () => { vivo = false; };
  }, [rutinaId, entrenamientoId, editando]);

  // Persistir el borrador en cada cambio. Antes las series vivían sólo en
  // memoria: una llamada entrante o que iOS descartara la app se llevaba la
  // sesión entera. En edición no hay borrador, se guarda con el botón.
  useEffect(() => {
    if (!cargado || editando || guardadoRef.current) return;
    if (Object.keys(series).length === 0) return;
    saveBorrador(rutinaId, {
      series,
      horaInicio: horaInicio.current,
      gimnasio: gimnasioActual,
    });
  }, [series, gimnasioActual, cargado, editando, rutinaId]);

  const hayDatos = useCallback(() => (
    Object.values(series).some(lista =>
      (lista || []).some(s => s.peso?.trim() || s.reps?.trim() || s.nota?.trim())
    )
  ), [series]);

  // Avisar antes de abandonar con trabajo sin guardar.
  useEffect(() => {
    const quitar = navigation.addListener('beforeRemove', (e) => {
      if (guardadoRef.current || !hayDatos()) return;
      e.preventDefault();
      Alert.alert(
        '¿Salir del entrenamiento?',
        editando
          ? 'Perderás los cambios que no hayas guardado.'
          : 'Se queda guardado como borrador y podrás seguir luego.',
        [
          { text: 'Seguir aquí', style: 'cancel' },
          { text: 'Salir', style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
        ]
      );
    });
    return quitar;
  }, [navigation, hayDatos, editando]);

  const agregarSerie = (ejId) => {
    setSeries(prev => ({ ...prev, [ejId]: [...(prev[ejId] || []), serieVacia()] }));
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
    // Antes se podía guardar una sesión con cero series, que luego contaba
    // como día entrenado en el calendario.
    const totalSeries = Object.values(series).reduce((n, l) => n + (l?.length || 0), 0);
    if (totalSeries === 0) {
      Alert.alert('Sin series', 'Añade al menos una serie antes de guardar.');
      return;
    }
    if (!hayDatos()) {
      Alert.alert('Series vacías', 'Rellena el peso o las repeticiones de alguna serie.');
      return;
    }

    const entrenamiento = {
      id: entrenamientoId || crearId(),
      rutinaId: rutina.id,
      rutinaNombre: rutina.nombre,
      fecha: editando ? undefined : new Date().toISOString(),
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

    guardadoRef.current = true;

    if (editando) {
      const todos = await getEntrenamientos();
      const original = todos.find(e => e.id === entrenamientoId);
      // Conservar la fecha original: es la que ordena el histórico.
      entrenamiento.fecha = original?.fecha || new Date().toISOString();
      await updateEntrenamiento(entrenamiento);
    } else {
      await saveEntrenamiento(entrenamiento);
      await deleteBorrador(rutinaId);
    }
    if (gimnasioActual) await setUltimoGimnasio(gimnasioActual);

    Alert.alert('¡Listo!', editando ? 'Cambios guardados.' : '¡Entrenamiento guardado correctamente!', [
      { text: 'Genial', onPress: () => navigation.goBack() },
    ]);
  };

  const descartarBorrador = () => {
    Alert.alert('Descartar entrenamiento', '¿Seguro que quieres borrar lo que llevas?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Descartar', style: 'destructive', onPress: async () => {
          guardadoRef.current = true;
          await deleteBorrador(rutinaId);
          navigation.goBack();
        },
      },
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
    setGimnasios(await getGimnasios());
    if (gimnasioActual?.id === editandoGym.id) setGimnasioActual(actualizado);
    setEditandoGym(null);
    setNombreGymEdit('');
  };

  const agregarGimnasio = () => {
    setEditandoGym({ id: crearId(), nombre: '' });
    setNombreGymEdit('');
  };

  const confirmarNuevoGym = async () => {
    if (!editandoGym) return;
    const n = nombreGymEdit.trim();
    if (!n) return;
    await saveGimnasio({ ...editandoGym, nombre: n });
    setGimnasios(await getGimnasios());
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
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>{rutina.nombre}</Text>
              <Text style={styles.headerSub}>
                {editando
                  ? 'Editando entrenamiento'
                  : new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
              </Text>
            </View>
          </View>

          <View style={styles.gymChipRow}>
            {gimnasioActual ? (
              <>
                <View style={styles.gymChip}>
                  <Text style={styles.gymChipText}>🏢 {gimnasioActual.nombre}</Text>
                </View>
                <TouchableOpacity
                  style={styles.gymChangeBtn}
                  onPress={() => setGimModal(true)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`Cambiar gimnasio, actualmente ${gimnasioActual.nombre}`}
                >
                  <Text style={styles.gymChangeBtnText}>Cambiar</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={styles.gymSelectBtn}
                onPress={() => setGimModal(true)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Seleccionar gimnasio"
              >
                <Text style={styles.gymSelectBtnText}>🏢 Seleccionar gimnasio</Text>
              </TouchableOpacity>
            )}
          </View>

          {rutina.ejercicios.map(ej => {
            const seriesEj = series[ej.id] || [];
            const prevSeries = ultimaSesion[ej.id] || [];
            return (
              <View key={ej.id} style={styles.ejercicioCard}>
                <View style={styles.ejercicioHeader}>
                  <Text style={styles.ejercicioNombre}>{ej.nombre}</Text>
                  <View style={styles.seriesBadge}>
                    <Text style={styles.seriesBadgeText}>{seriesEj.length} series</Text>
                  </View>
                </View>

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
                  const badgeBg = color === 'green' ? colors.success
                    : color === 'yellow' ? colors.warning
                    : color === 'red' ? colors.danger : colors.primaryLight;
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
                        accessibilityLabel={`${ej.nombre}, serie ${idx + 1}, peso en kilos`}
                      />
                      <TextInput
                        style={[styles.serieInput, { width: 50 }]}
                        value={s.reps}
                        onChangeText={v => actualizarSerie(ej.id, idx, 'reps', v)}
                        placeholder={prevSeries[idx]?.reps || '0'}
                        placeholderTextColor={colors.muted}
                        keyboardType="number-pad"
                        accessibilityLabel={`${ej.nombre}, serie ${idx + 1}, repeticiones`}
                      />
                      <TextInput
                        style={[styles.serieInput, { flex: 1 }]}
                        value={s.nota}
                        onChangeText={v => actualizarSerie(ej.id, idx, 'nota', v)}
                        placeholder="nota..."
                        placeholderTextColor={colors.muted}
                        accessibilityLabel={`${ej.nombre}, serie ${idx + 1}, nota`}
                      />
                      <TouchableOpacity
                        style={styles.deleteSerieBtn}
                        onPress={() => eliminarSerie(ej.id, idx)}
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar serie ${idx + 1} de ${ej.nombre}`}
                      >
                        <Text style={styles.deleteSerieTxt}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}

                <TouchableOpacity
                  style={styles.addSerieBtn}
                  onPress={() => agregarSerie(ej.id)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`Añadir serie a ${ej.nombre}`}
                >
                  <Text style={styles.addSerieTxt}>+ Añadir serie</Text>
                </TouchableOpacity>
              </View>
            );
          })}

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={guardar}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={editando ? 'Guardar cambios' : 'Guardar entrenamiento'}
          >
            <Text style={styles.saveBtnText}>
              {editando ? '💾  Guardar cambios' : '💾  Guardar entrenamiento'}
            </Text>
          </TouchableOpacity>

          {!editando && hayDatos() && (
            <TouchableOpacity
              style={styles.discardBtn}
              onPress={descartarBorrador}
              accessibilityRole="button"
              accessibilityLabel="Descartar este entrenamiento"
            >
              <Text style={styles.discardTxt}>Descartar entrenamiento</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={gimModal} transparent animationType="fade" onRequestClose={() => setGimModal(false)}>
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
                      accessibilityLabel="Nombre del gimnasio"
                    />
                    <TouchableOpacity
                      style={styles.gymConfirmBtn}
                      onPress={guardarNombreGym}
                      accessibilityRole="button"
                      accessibilityLabel="Confirmar nombre"
                    >
                      <Text style={styles.gymConfirmTxt}>✓</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.gymNameBtn}
                      onPress={() => seleccionarGimnasio(gym)}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={`Entrenar en ${gym.nombre}`}
                    >
                      <Text style={styles.gymNameTxt}>{gym.nombre}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.gymEditBtn}
                      onPress={() => iniciarEdicionGym(gym)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Renombrar ${gym.nombre}`}
                    >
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
                  accessibilityLabel="Nombre del nuevo gimnasio"
                />
                <TouchableOpacity
                  style={styles.gymConfirmBtn}
                  onPress={confirmarNuevoGym}
                  accessibilityRole="button"
                  accessibilityLabel="Crear gimnasio"
                >
                  <Text style={styles.gymConfirmTxt}>✓</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={styles.gymAddBtn}
              onPress={agregarGimnasio}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Añadir gimnasio"
            >
              <Text style={styles.gymAddBtnText}>＋ Añadir gimnasio</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalBtnCancel}
              onPress={() => setGimModal(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar selector de gimnasio"
            >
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
  discardBtn: { marginTop: 12, paddingVertical: 14, alignItems: 'center' },
  discardTxt: { color: colors.danger, fontWeight: '600', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center' },
  modalBox: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 24, width: '85%' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 16 },
  modalBtnCancel: { marginTop: 8, padding: 12, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center' },
  modalBtnCancelText: { color: colors.muted, fontWeight: '600' },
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
  gymConfirmTxt: { color: colors.white, fontWeight: '700', fontSize: 18 },
  gymAddBtn: {
    marginTop: 4, borderWidth: 1.5, borderColor: colors.primary,
    borderStyle: 'dashed', borderRadius: radius.md,
    paddingVertical: 12, alignItems: 'center',
  },
  gymAddBtnText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
