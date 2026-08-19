import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Modal } from 'react-native';
import { saveSalud, formatearDuracion } from '../salud';
import { colors, radius, shadow } from '../theme';

function fechaLarga(iso) {
  const d = new Date(iso);
  const dia = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `${dia} · ${hora}`;
}

/**
 * Confirmación del import de Salud disparado por el atajo.
 * `payload` es lo que devuelve parseImportURL; `error` es su mensaje si falló.
 */
export default function ImportSaludModal({ visible, payload, error, onClose }) {
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null);

  // Cada URL entrante abre el modal de cero: si no reseteamos, el resultado
  // de la importación anterior se quedaría pegado en pantalla.
  useEffect(() => {
    if (visible) {
      setResultado(null);
      setGuardando(false);
    }
  }, [visible, payload, error]);

  const confirmar = async () => {
    if (!payload?.workouts?.length) return;
    setGuardando(true);
    try {
      const r = await saveSalud(payload.workouts);
      setResultado(r);
    } catch {
      setResultado({ nuevos: 0, duplicados: 0, fallo: true });
    } finally {
      setGuardando(false);
    }
  };

  const workouts = payload?.workouts || [];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.box}>
          {error ? (
            <>
              <Text style={styles.emoji}>⚠️</Text>
              <Text style={styles.titulo}>No se pudo importar</Text>
              <Text style={styles.sub}>{error}</Text>
              <TouchableOpacity style={styles.btnPrimario} onPress={onClose} activeOpacity={0.85}>
                <Text style={styles.btnPrimarioTxt}>Entendido</Text>
              </TouchableOpacity>
            </>
          ) : resultado ? (
            <>
              <Text style={styles.emoji}>{resultado.fallo ? '⚠️' : '✅'}</Text>
              <Text style={styles.titulo}>
                {resultado.fallo ? 'No se pudo guardar' : '¡Importado!'}
              </Text>
              <Text style={styles.sub}>
                {resultado.fallo
                  ? 'Hubo un problema al guardar en el dispositivo.'
                  : [
                      resultado.nuevos > 0
                        ? `${resultado.nuevos} ${resultado.nuevos === 1 ? 'entrenamiento nuevo' : 'entrenamientos nuevos'}`
                        : null,
                      resultado.duplicados > 0
                        ? `${resultado.duplicados} ${resultado.duplicados === 1 ? 'ya estaba' : 'ya estaban'}`
                        : null,
                    ].filter(Boolean).join(' · ') || 'Nada nuevo que añadir.'}
              </Text>
              <TouchableOpacity style={styles.btnPrimario} onPress={onClose} activeOpacity={0.85}>
                <Text style={styles.btnPrimarioTxt}>Listo</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.emoji}>❤️</Text>
              <Text style={styles.titulo}>Datos de Salud</Text>
              <Text style={styles.sub}>
                {workouts.length === 1
                  ? 'Se ha encontrado 1 entrenamiento de fuerza.'
                  : `Se han encontrado ${workouts.length} entrenamientos de fuerza.`}
                {payload?.descartados > 0 && ` (${payload.descartados} sin fecha válida, se omiten)`}
              </Text>

              <ScrollView style={styles.lista} showsVerticalScrollIndicator={false}>
                {workouts.map(w => {
                  const dur = formatearDuracion(w.duracionSeg);
                  return (
                    <View key={w.id} style={styles.item}>
                      <Text style={styles.itemFecha}>{fechaLarga(w.inicio)}</Text>
                      <View style={styles.chips}>
                        {dur && (
                          <View style={styles.chip}><Text style={styles.chipTxt}>⏱ {dur}</Text></View>
                        )}
                        {w.kcal !== null && (
                          <View style={styles.chip}><Text style={styles.chipTxt}>🔥 {Math.round(w.kcal)} kcal</Text></View>
                        )}
                        {w.fcMedia !== null && (
                          <View style={styles.chip}><Text style={styles.chipTxt}>❤️ {Math.round(w.fcMedia)} ppm</Text></View>
                        )}
                        {w.fcMax !== null && (
                          <View style={styles.chip}><Text style={styles.chipTxt}>⤴ {Math.round(w.fcMax)} máx</Text></View>
                        )}
                      </View>
                      {w.fuente && <Text style={styles.itemFuente}>{w.fuente}</Text>}
                    </View>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                style={[styles.btnPrimario, guardando && styles.btnDeshabilitado]}
                onPress={confirmar}
                disabled={guardando}
                activeOpacity={0.85}
              >
                <Text style={styles.btnPrimarioTxt}>
                  {guardando ? 'Guardando…' : '💾  Guardar'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnCancel} onPress={onClose} disabled={guardando}>
                <Text style={styles.btnCancelTxt}>Cancelar</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  box: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 24, width: '86%', maxHeight: '80%', ...shadow.md },
  emoji: { fontSize: 40, textAlign: 'center', marginBottom: 8 },
  titulo: { fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'center' },
  sub: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 6, marginBottom: 16, lineHeight: 20 },
  lista: { marginBottom: 16 },
  item: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 14, marginBottom: 10 },
  itemFecha: { fontSize: 14, fontWeight: '700', color: colors.text, textTransform: 'capitalize' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: colors.border },
  chipTxt: { fontSize: 12, color: colors.text, fontWeight: '600' },
  itemFuente: { fontSize: 11, color: colors.muted, marginTop: 8 },
  btnPrimario: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', ...shadow.sm },
  btnDeshabilitado: { opacity: 0.6 },
  btnPrimarioTxt: { color: colors.white, fontSize: 16, fontWeight: '700' },
  btnCancel: { marginTop: 8, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center' },
  btnCancelTxt: { color: colors.muted, fontWeight: '600' },
});
