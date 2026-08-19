import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Alert, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Swipeable } from 'react-native-gesture-handler';
import { getRutinas, saveRutina, crearId } from '../storage';
import { colors, radius, shadow } from '../theme';

export default function DetalleRutinaScreen({ route, navigation }) {
  const { rutinaId } = route.params;
  const [rutina, setRutina] = useState(null);
  const [nombre, setNombre] = useState('');

  // Rename modal state
  const [renombreModal, setRenombreModal] = useState(false);
  const [ejercicioEditando, setEjercicioEditando] = useState(null);
  const [nuevoNombre, setNuevoNombre] = useState('');

  const cargar = useCallback(() => {
    async function fetchData() {
      const rutinas = await getRutinas();
      const r = rutinas.find(x => x.id === rutinaId);
      if (r) {
        setRutina(r);
        navigation.setOptions({ title: r.nombre });
      }
    }
    fetchData();
  }, [rutinaId]);

  useFocusEffect(cargar);

  const agregarEjercicio = async () => {
    const n = nombre.trim();
    if (!n || !rutina) return;
    const nuevo = { id: crearId(), nombre: n };
    const actualizada = { ...rutina, ejercicios: [...rutina.ejercicios, nuevo] };
    await saveRutina(actualizada);
    setNombre('');
    cargar();
  };

  const eliminarEjercicio = (ejId, ejNombre) => {
    Alert.alert('Eliminar ejercicio', `¿Eliminar "${ejNombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive', onPress: async () => {
          const actualizada = { ...rutina, ejercicios: rutina.ejercicios.filter(e => e.id !== ejId) };
          await saveRutina(actualizada);
          cargar();
        },
      },
    ]);
  };

  const abrirRenombrar = (ej) => {
    setEjercicioEditando(ej);
    setNuevoNombre(ej.nombre);
    setRenombreModal(true);
  };

  const guardarNombre = async () => {
    if (!ejercicioEditando || !rutina) return;
    const n = nuevoNombre.trim();
    if (!n) return;
    const ejerciciosActualizados = rutina.ejercicios.map(e =>
      e.id === ejercicioEditando.id ? { ...e, nombre: n } : e
    );
    const actualizada = { ...rutina, ejercicios: ejerciciosActualizados };
    await saveRutina(actualizada);
    setRenombreModal(false);
    setEjercicioEditando(null);
    setNuevoNombre('');
    cargar();
  };

  if (!rutina) return null;

  const renderLeftActions = (ej) => (
    <TouchableOpacity
      style={styles.editAction}
      onPress={() => abrirRenombrar(ej)}
      activeOpacity={0.8}
    >
      <Text style={{ fontSize: 20 }}>✏️</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <TouchableOpacity
        style={styles.startBtn}
        onPress={() => navigation.navigate('Entrenar', { rutinaId })}
        activeOpacity={0.85}
      >
        <Text style={styles.startBtnEmoji}>▶</Text>
        <Text style={styles.startBtnText}>Empezar entrenamiento</Text>
      </TouchableOpacity>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ejercicios</Text>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={nombre}
          onChangeText={setNombre}
          placeholder="Nuevo ejercicio..."
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          onSubmitEditing={agregarEjercicio}
        />
        <TouchableOpacity style={styles.addBtn} onPress={agregarEjercicio} activeOpacity={0.8}>
          <Text style={styles.addBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={rutina.ejercicios}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <Swipeable renderLeftActions={() => renderLeftActions(item)}>
            <View style={styles.card}>
              <View style={styles.cardLeft}>
                <View style={styles.numberBadge}>
                  <Text style={styles.numberText}>{index + 1}</Text>
                </View>
                <Text style={styles.cardTitle}>{item.nombre}</Text>
              </View>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => eliminarEjercicio(item.id, item.nombre)}
              >
                <Text style={styles.deleteBtnText}>🗑️</Text>
              </TouchableOpacity>
            </View>
          </Swipeable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🏃</Text>
            <Text style={styles.emptyText}>Sin ejercicios aún</Text>
            <Text style={styles.emptyHint}>Añade tu primer ejercicio arriba</Text>
          </View>
        }
      />

      <Modal visible={renombreModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Renombrar</Text>
            <TextInput
              style={styles.modalInput}
              value={nuevoNombre}
              onChangeText={setNuevoNombre}
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setRenombreModal(false)}>
                <Text style={styles.modalBtnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={guardarNombre}>
                <Text style={styles.modalBtnSaveText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  startBtn: {
    margin: 20, backgroundColor: colors.primary, borderRadius: radius.lg,
    paddingVertical: 18, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 10, ...shadow.md,
  },
  startBtnEmoji: { color: colors.white, fontSize: 16 },
  startBtnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  section: { paddingHorizontal: 20, marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  inputRow: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16, gap: 10 },
  input: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius.md,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: colors.text,
    ...shadow.sm,
  },
  addBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    width: 50, alignItems: 'center', justifyContent: 'center', ...shadow.sm,
  },
  addBtnText: { color: colors.white, fontSize: 26, fontWeight: '300', lineHeight: 32 },
  list: { paddingHorizontal: 20, paddingBottom: 40 },
  card: {
    backgroundColor: colors.card, borderRadius: radius.lg,
    padding: 16, marginBottom: 10, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', ...shadow.sm,
  },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  numberBadge: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  numberText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: colors.text, flex: 1 },
  deleteBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center',
  },
  deleteBtnText: { fontSize: 16 },
  editAction: {
    backgroundColor: '#4A90E2',
    width: 60,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    marginBottom: 10,
  },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyEmoji: { fontSize: 50, marginBottom: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: colors.text },
  emptyHint: { fontSize: 13, color: colors.muted, marginTop: 4 },
  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 24, width: '85%' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1A1A1A', marginBottom: 16 },
  modalInput: { borderWidth: 1.5, borderColor: '#5B4FE8', borderRadius: 10, padding: 12, fontSize: 16, color: '#1A1A1A', marginBottom: 20 },
  modalBtns: { flexDirection: 'row', gap: 10 },
  modalBtnCancel: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#EEEEEE', alignItems: 'center' },
  modalBtnCancelText: { color: '#888', fontWeight: '600' },
  modalBtnSave: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#5B4FE8', alignItems: 'center' },
  modalBtnSaveText: { color: '#fff', fontWeight: '700' },
});
