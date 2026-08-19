import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Alert, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Swipeable } from 'react-native-gesture-handler';
import { getRutinas, saveRutina, deleteRutina, crearId } from '../storage';
import ModalRenombrar from '../components/ModalRenombrar';
import { colors, radius, shadow } from '../theme';

export default function RutinasScreen({ navigation }) {
  const [rutinas, setRutinas] = useState([]);
  const [nombre, setNombre] = useState('');

  // Rename modal state
  const [renombreModal, setRenombreModal] = useState(false);
  const [rutinaEditando, setRutinaEditando] = useState(null);
  const [nuevoNombre, setNuevoNombre] = useState('');

  const cargar = useCallback(() => {
    async function fetchData() {
      const data = await getRutinas();
      setRutinas(data);
    }
    fetchData();
  }, []);

  useFocusEffect(cargar);

  const crear = async () => {
    const n = nombre.trim();
    if (!n) return;
    const nueva = { id: crearId(), nombre: n, ejercicios: [] };
    await saveRutina(nueva);
    setNombre('');
    cargar();
  };

  const eliminar = (id, nombreRutina) => {
    Alert.alert('Eliminar rutina', `¿Eliminar "${nombreRutina}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await deleteRutina(id); cargar(); } },
    ]);
  };

  const abrirRenombrar = (rutina) => {
    setRutinaEditando(rutina);
    setNuevoNombre(rutina.nombre);
    setRenombreModal(true);
  };

  const guardarNombre = async () => {
    if (!rutinaEditando) return;
    const n = nuevoNombre.trim();
    if (!n) return;
    await saveRutina({ ...rutinaEditando, nombre: n });
    setRenombreModal(false);
    setRutinaEditando(null);
    setNuevoNombre('');
    cargar();
  };

  const renderLeftActions = (item) => (
    <TouchableOpacity
      style={styles.editAction}
      onPress={() => abrirRenombrar(item)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`Renombrar rutina ${item.nombre}`}
    >
      <Text style={{ fontSize: 20 }}>✏️</Text>
    </TouchableOpacity>
  );

  const renderRightActions = (item) => (
    <TouchableOpacity
      style={styles.deleteAction}
      onPress={() => eliminar(item.id, item.nombre)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`Eliminar rutina ${item.nombre}`}
    >
      <Text style={{ fontSize: 20 }}>🗑️</Text>
    </TouchableOpacity>
  );

  const renderRutina = ({ item }) => (
    <Swipeable
      renderLeftActions={() => renderLeftActions(item)}
      renderRightActions={() => renderRightActions(item)}
    >
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('DetalleRutina', { rutinaId: item.id })}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={`Rutina ${item.nombre}, ${item.ejercicios.length} ejercicios`}
        accessibilityHint="Desliza a la derecha para renombrar, a la izquierda para eliminar"
      >
        <View style={styles.cardLeft}>
          <View style={styles.iconContainer}>
            <Text style={styles.iconEmoji}>💪</Text>
          </View>
          <View>
            <Text style={styles.cardTitle}>{item.nombre}</Text>
            <Text style={styles.cardSub}>
              {item.ejercicios.length === 0
                ? 'Sin ejercicios aún'
                : `${item.ejercicios.length} ejercicio${item.ejercicios.length !== 1 ? 's' : ''}`}
            </Text>
          </View>
        </View>
        <View style={styles.chevron}>
          <Text style={styles.chevronText}>›</Text>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.title}>Mis Rutinas</Text>
        <Text style={styles.subtitle}>{rutinas.length} rutina{rutinas.length !== 1 ? 's' : ''} guardada{rutinas.length !== 1 ? 's' : ''}</Text>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={nombre}
          onChangeText={setNombre}
          placeholder="Nueva rutina..."
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          onSubmitEditing={crear}
          accessibilityLabel="Nombre de la nueva rutina"
        />
        <TouchableOpacity
          style={styles.addBtn}
          onPress={crear}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Crear rutina"
        >
          <Text style={styles.addBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={rutinas}
        keyExtractor={item => item.id}
        renderItem={renderRutina}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🏋️</Text>
            <Text style={styles.emptyText}>Sin rutinas aún</Text>
            <Text style={styles.emptyHint}>¡Crea tu primera rutina arriba!</Text>
          </View>
        }
      />

      <ModalRenombrar
        visible={renombreModal}
        titulo="Renombrar rutina"
        valor={nuevoNombre}
        onChange={setNuevoNombre}
        onGuardar={guardarNombre}
        onCancelar={() => setRenombreModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 2 },
  inputRow: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16, gap: 10 },
  input: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius.md,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: colors.text,
    ...shadow.sm,
  },
  addBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    width: 50, alignItems: 'center', justifyContent: 'center',
    ...shadow.sm,
  },
  addBtnText: { color: colors.white, fontSize: 26, fontWeight: '300', lineHeight: 32 },
  list: { paddingHorizontal: 20, paddingBottom: 40 },
  card: {
    backgroundColor: colors.card, borderRadius: radius.lg,
    padding: 16, marginBottom: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
    ...shadow.sm,
  },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
  iconContainer: {
    width: 48, height: 48, borderRadius: radius.md,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  iconEmoji: { fontSize: 22 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  chevron: { paddingLeft: 8 },
  chevronText: { fontSize: 24, color: colors.muted, fontWeight: '300' },
  deleteAction: {
    backgroundColor: colors.danger,
    width: 70,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    marginBottom: 12,
  },
  editAction: {
    backgroundColor: colors.info,
    width: 60,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    marginBottom: 12,
  },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyEmoji: { fontSize: 60, marginBottom: 16 },
  emptyText: { fontSize: 20, fontWeight: '700', color: colors.text },
  emptyHint: { fontSize: 14, color: colors.muted, marginTop: 6 },
});
