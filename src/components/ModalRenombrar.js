import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { colors, radius } from '../theme';

/**
 * Modal de renombrar, compartido por Rutinas y Detalle de rutina: los dos
 * tenían el mismo bloque copiado, con los colores a fuego.
 */
export default function ModalRenombrar({
  visible,
  titulo = 'Renombrar',
  valor,
  onChange,
  onGuardar,
  onCancelar,
  placeholder,
}) {
  const vacio = !valor?.trim();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar}>
      <View style={styles.overlay}>
        <View style={styles.box}>
          <Text style={styles.titulo}>{titulo}</Text>
          <TextInput
            style={styles.input}
            value={valor}
            onChangeText={onChange}
            autoFocus
            selectTextOnFocus
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            returnKeyType="done"
            onSubmitEditing={vacio ? undefined : onGuardar}
            accessibilityLabel={titulo}
          />
          <View style={styles.botones}>
            <TouchableOpacity
              style={styles.btnCancel}
              onPress={onCancelar}
              accessibilityRole="button"
              accessibilityLabel="Cancelar"
            >
              <Text style={styles.btnCancelTxt}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnSave, vacio && styles.btnDeshabilitado]}
              onPress={onGuardar}
              disabled={vacio}
              accessibilityRole="button"
              accessibilityLabel="Guardar nombre"
              accessibilityState={{ disabled: vacio }}
            >
              <Text style={styles.btnSaveTxt}>Guardar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center' },
  box: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 24, width: '85%' },
  titulo: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 16 },
  input: {
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: radius.sm,
    padding: 12, fontSize: 16, color: colors.text, marginBottom: 20,
  },
  botones: { flexDirection: 'row', gap: 10 },
  btnCancel: {
    flex: 1, padding: 12, borderRadius: radius.sm,
    borderWidth: 1.5, borderColor: colors.border, alignItems: 'center',
  },
  btnCancelTxt: { color: colors.muted, fontWeight: '600' },
  btnSave: { flex: 1, padding: 12, borderRadius: radius.sm, backgroundColor: colors.primary, alignItems: 'center' },
  btnDeshabilitado: { opacity: 0.5 },
  btnSaveTxt: { color: colors.white, fontWeight: '700' },
});
