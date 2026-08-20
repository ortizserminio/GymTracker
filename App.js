import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text, View, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Linking from 'expo-linking';
import { colors } from './src/theme';
import { saveRutina, saveEntrenamiento, getSeedHecho, setSeedHecho } from './src/storage';
import { parseImportURL } from './src/salud';

import RutinasScreen from './src/screens/RutinasScreen';
import DetalleRutinaScreen from './src/screens/DetalleRutinaScreen';
import EntrenarScreen from './src/screens/EntrenarScreen';
import HistorialScreen from './src/screens/HistorialScreen';
import ProgresoScreen from './src/screens/ProgresoScreen';
import ImportSaludModal from './src/screens/ImportSaludModal';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function TabIcon({ emoji, focused }) {
  return (
    <View style={[styles.tabIconContainer, focused && styles.tabIconActive]}>
      <Text style={styles.tabEmoji}>{emoji}</Text>
    </View>
  );
}

function RutinasStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="Rutinas" component={RutinasScreen} options={{ title: 'Mis Rutinas' }} />
      <Stack.Screen name="DetalleRutina" component={DetalleRutinaScreen} />
      <Stack.Screen name="Entrenar" component={EntrenarScreen} options={{ title: 'Entrenamiento' }} />
    </Stack.Navigator>
  );
}

// Datos de ejemplo para que la app no arranque vacía. Antes se re-sembraban
// cada vez que el histórico quedaba a cero; ahora se marcan con `demo: true`
// y una bandera impide repetirlo, para que se puedan borrar de verdad.
async function seedData() {
  if (await getSeedHecho()) return;

  await saveRutina({
    id: '1000', nombre: 'Push', demo: true, ejercicios: [
      { id: '1001', nombre: 'Press de banca' },
      { id: '1002', nombre: 'Press inclinado' },
      { id: '1003', nombre: 'Aperturas' },
    ],
  });
  await saveRutina({
    id: '2000', nombre: 'Pull', demo: true, ejercicios: [
      { id: '2001', nombre: 'Dominadas' },
      { id: '2002', nombre: 'Remo con barra' },
      { id: '2003', nombre: 'Curl de bíceps' },
    ],
  });
  await saveRutina({
    id: '3000', nombre: 'Piernas', demo: true, ejercicios: [
      { id: '3001', nombre: 'Sentadilla' },
      { id: '3002', nombre: 'Prensa' },
      { id: '3003', nombre: 'Curl femoral' },
    ],
  });

  const d = (dias) => new Date(Date.now() - dias * 86400000).toISOString();
  const entrenamientos = [
    // PUSH — 8 sesiones
    { id: 'p1', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(56),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '65', reps: '10', nota: '' }, { peso: '67.5', reps: '8', nota: '' }, { peso: '67.5', reps: '7', nota: '' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '55', reps: '10', nota: '' }, { peso: '55', reps: '9', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '18', reps: '12', nota: '' }, { peso: '18', reps: '12', nota: '' }] },
      ]},
    { id: 'p2', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(49),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '67.5', reps: '10', nota: '' }, { peso: '70', reps: '8', nota: '' }, { peso: '70', reps: '7', nota: '' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '57.5', reps: '10', nota: '' }, { peso: '57.5', reps: '9', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '18', reps: '12', nota: '' }, { peso: '20', reps: '10', nota: '' }] },
      ]},
    { id: 'p3', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(42),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '70', reps: '10', nota: '' }, { peso: '72.5', reps: '8', nota: '' }, { peso: '72.5', reps: '6', nota: '' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '60', reps: '10', nota: '' }, { peso: '60', reps: '8', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '20', reps: '12', nota: '' }, { peso: '20', reps: '11', nota: '' }] },
      ]},
    { id: 'p4', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(35),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '72.5', reps: '10', nota: '' }, { peso: '75', reps: '8', nota: '' }, { peso: '75', reps: '7', nota: '' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '60', reps: '10', nota: '' }, { peso: '62.5', reps: '8', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '20', reps: '12', nota: '' }, { peso: '22', reps: '10', nota: '' }] },
      ]},
    { id: 'p5', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(28),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '75', reps: '10', nota: '' }, { peso: '77.5', reps: '8', nota: '' }, { peso: '77.5', reps: '6', nota: '' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '62.5', reps: '10', nota: '' }, { peso: '65', reps: '7', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '22', reps: '12', nota: '' }, { peso: '22', reps: '11', nota: '' }] },
      ]},
    { id: 'p6', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(21),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '77.5', reps: '10', nota: '' }, { peso: '80', reps: '8', nota: '' }, { peso: '80', reps: '6', nota: 'buen día' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '65', reps: '10', nota: '' }, { peso: '65', reps: '8', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '22', reps: '12', nota: '' }, { peso: '24', reps: '10', nota: '' }] },
      ]},
    { id: 'p7', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(14),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '80', reps: '10', nota: '' }, { peso: '82.5', reps: '8', nota: '' }, { peso: '82.5', reps: '6', nota: '' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '65', reps: '10', nota: '' }, { peso: '67.5', reps: '8', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '24', reps: '12', nota: '' }, { peso: '24', reps: '11', nota: '' }] },
      ]},
    { id: 'p8', rutinaId: '1000', demo: true, rutinaNombre: 'Push', fecha: d(7),
      ejercicios: [
        { id: '1001', nombre: 'Press de banca', series: [{ peso: '82.5', reps: '10', nota: '' }, { peso: '85', reps: '8', nota: 'récord' }, { peso: '85', reps: '6', nota: '' }] },
        { id: '1002', nombre: 'Press inclinado', series: [{ peso: '67.5', reps: '10', nota: '' }, { peso: '70', reps: '7', nota: '' }] },
        { id: '1003', nombre: 'Aperturas', series: [{ peso: '24', reps: '12', nota: '' }, { peso: '26', reps: '10', nota: '' }] },
      ]},

    // PULL — 8 sesiones
    { id: 'l1', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(54),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '0', reps: '7', nota: '' }, { peso: '0', reps: '6', nota: '' }, { peso: '0', reps: '5', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '70', reps: '10', nota: '' }, { peso: '70', reps: '9', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '13', reps: '12', nota: '' }, { peso: '13', reps: '10', nota: '' }] },
      ]},
    { id: 'l2', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(47),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '0', reps: '8', nota: '' }, { peso: '0', reps: '7', nota: '' }, { peso: '0', reps: '6', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '72.5', reps: '10', nota: '' }, { peso: '72.5', reps: '8', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '14', reps: '12', nota: '' }, { peso: '14', reps: '10', nota: '' }] },
      ]},
    { id: 'l3', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(40),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '2.5', reps: '8', nota: 'lastre' }, { peso: '2.5', reps: '7', nota: '' }, { peso: '2.5', reps: '5', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '75', reps: '10', nota: '' }, { peso: '75', reps: '9', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '14', reps: '12', nota: '' }, { peso: '15', reps: '10', nota: '' }] },
      ]},
    { id: 'l4', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(33),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '5', reps: '8', nota: '' }, { peso: '5', reps: '7', nota: '' }, { peso: '5', reps: '5', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '77.5', reps: '10', nota: '' }, { peso: '77.5', reps: '8', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '15', reps: '12', nota: '' }, { peso: '15', reps: '10', nota: '' }] },
      ]},
    { id: 'l5', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(26),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '5', reps: '9', nota: '' }, { peso: '7.5', reps: '7', nota: '' }, { peso: '7.5', reps: '5', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '80', reps: '10', nota: '' }, { peso: '80', reps: '8', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '15', reps: '12', nota: '' }, { peso: '16', reps: '9', nota: '' }] },
      ]},
    { id: 'l6', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(19),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '7.5', reps: '8', nota: '' }, { peso: '7.5', reps: '7', nota: '' }, { peso: '10', reps: '5', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '80', reps: '10', nota: '' }, { peso: '82.5', reps: '8', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '16', reps: '12', nota: '' }, { peso: '16', reps: '10', nota: '' }] },
      ]},
    { id: 'l7', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(12),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '10', reps: '8', nota: '' }, { peso: '10', reps: '7', nota: '' }, { peso: '10', reps: '6', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '82.5', reps: '10', nota: '' }, { peso: '85', reps: '7', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '16', reps: '12', nota: '' }, { peso: '17', reps: '9', nota: '' }] },
      ]},
    { id: 'l8', rutinaId: '2000', demo: true, rutinaNombre: 'Pull', fecha: d(5),
      ejercicios: [
        { id: '2001', nombre: 'Dominadas', series: [{ peso: '10', reps: '9', nota: '' }, { peso: '12.5', reps: '7', nota: 'récord' }, { peso: '12.5', reps: '5', nota: '' }] },
        { id: '2002', nombre: 'Remo con barra', series: [{ peso: '85', reps: '10', nota: '' }, { peso: '87.5', reps: '7', nota: '' }] },
        { id: '2003', nombre: 'Curl de bíceps', series: [{ peso: '17', reps: '12', nota: '' }, { peso: '17', reps: '10', nota: '' }] },
      ]},

    // PIERNAS — 8 sesiones
    { id: 'g1', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(52),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '85', reps: '8', nota: '' }, { peso: '90', reps: '6', nota: '' }, { peso: '90', reps: '5', nota: '' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '130', reps: '10', nota: '' }, { peso: '140', reps: '8', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '35', reps: '12', nota: '' }, { peso: '35', reps: '10', nota: '' }] },
      ]},
    { id: 'g2', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(45),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '90', reps: '8', nota: '' }, { peso: '95', reps: '6', nota: '' }, { peso: '95', reps: '5', nota: '' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '140', reps: '10', nota: '' }, { peso: '150', reps: '8', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '37.5', reps: '12', nota: '' }, { peso: '37.5', reps: '10', nota: '' }] },
      ]},
    { id: 'g3', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(38),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '95', reps: '8', nota: '' }, { peso: '100', reps: '6', nota: '' }, { peso: '100', reps: '5', nota: '' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '150', reps: '10', nota: '' }, { peso: '160', reps: '8', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '37.5', reps: '12', nota: '' }, { peso: '40', reps: '10', nota: '' }] },
      ]},
    { id: 'g4', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(31),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '100', reps: '8', nota: '' }, { peso: '105', reps: '6', nota: '' }, { peso: '105', reps: '5', nota: 'buen día' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '160', reps: '10', nota: '' }, { peso: '170', reps: '7', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '40', reps: '12', nota: '' }, { peso: '40', reps: '10', nota: '' }] },
      ]},
    { id: 'g5', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(24),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '105', reps: '8', nota: '' }, { peso: '107.5', reps: '6', nota: '' }, { peso: '107.5', reps: '5', nota: '' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '170', reps: '10', nota: '' }, { peso: '175', reps: '7', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '40', reps: '12', nota: '' }, { peso: '42.5', reps: '9', nota: '' }] },
      ]},
    { id: 'g6', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(17),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '107.5', reps: '8', nota: '' }, { peso: '110', reps: '6', nota: '' }, { peso: '110', reps: '5', nota: '' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '175', reps: '10', nota: '' }, { peso: '180', reps: '7', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '42.5', reps: '12', nota: '' }, { peso: '42.5', reps: '10', nota: '' }] },
      ]},
    { id: 'g7', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(10),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '110', reps: '8', nota: '' }, { peso: '112.5', reps: '6', nota: '' }, { peso: '112.5', reps: '5', nota: '' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '180', reps: '10', nota: '' }, { peso: '185', reps: '7', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '42.5', reps: '12', nota: '' }, { peso: '45', reps: '9', nota: '' }] },
      ]},
    { id: 'g8', rutinaId: '3000', demo: true, rutinaNombre: 'Piernas', fecha: d(3),
      ejercicios: [
        { id: '3001', nombre: 'Sentadilla', series: [{ peso: '112.5', reps: '8', nota: '' }, { peso: '115', reps: '6', nota: 'récord' }, { peso: '115', reps: '5', nota: '' }] },
        { id: '3002', nombre: 'Prensa', series: [{ peso: '185', reps: '10', nota: '' }, { peso: '190', reps: '7', nota: '' }] },
        { id: '3003', nombre: 'Curl femoral', series: [{ peso: '45', reps: '12', nota: '' }, { peso: '45', reps: '10', nota: '' }] },
      ]},
  ];

  for (const e of entrenamientos) {
    await saveEntrenamiento(e);
  }

  await setSeedHecho();
}

/**
 * Escucha los enlaces gymtracker://import?data=... que dispara el atajo de iOS.
 *
 * Usamos addEventListener en vez del hook useURL porque useURL guarda la URL en
 * estado: si el atajo se ejecuta dos veces con los mismos datos (p. ej. tras
 * cancelar el modal), la cadena es idéntica, React no re-renderiza y la app
 * parecería no responder. Aquí cada evento crea un objeto nuevo y siempre abre.
 */
function ImportadorSalud() {
  const [estado, setEstado] = useState(null); // { payload, error } | null

  useEffect(() => {
    let activo = true;

    const procesar = (url) => {
      if (!url || !activo) return;
      const { hostname, path, queryParams } = Linking.parse(url);
      // Según cómo se forme la URL, "import" cae en hostname o en path.
      const destino = hostname || path?.replace(/^\//, '');
      if (destino !== 'import') return;

      // `id` sólo sirve de key: fuerza a remontar el modal en cada URL, para
      // que no arrastre el resultado de la importación anterior.
      const id = Date.now();
      try {
        setEstado({ id, payload: parseImportURL(queryParams), error: null });
      } catch (e) {
        setEstado({ id, payload: null, error: e.message });
      }
    };

    // Arranque en frío: la app se abre desde cero por el enlace.
    Linking.getInitialURL().then(procesar).catch(() => {});
    // App ya viva en segundo plano.
    const sub = Linking.addEventListener('url', ({ url }) => procesar(url));

    return () => { activo = false; sub.remove(); };
  }, []);

  return (
    <ImportSaludModal
      key={estado?.id}
      visible={!!estado}
      payload={estado?.payload}
      error={estado?.error}
      onClose={() => setEstado(null)}
    />
  );
}

export default function App() {
  useEffect(() => { seedData(); }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: styles.tabLabel,
        }}
      >
        <Tab.Screen
          name="RutinasTab"
          component={RutinasStack}
          options={{
            title: 'Rutinas',
            tabBarIcon: ({ focused }) => <TabIcon emoji="💪" focused={focused} />,
          }}
        />
        <Tab.Screen
          name="Historial"
          component={HistorialScreen}
          options={{
            title: 'Historial',
            tabBarIcon: ({ focused }) => <TabIcon emoji="📅" focused={focused} />,
          }}
        />
        <Tab.Screen
          name="Progreso"
          component={ProgresoScreen}
          options={{
            title: 'Progreso',
            tabBarIcon: ({ focused }) => <TabIcon emoji="📈" focused={focused} />,
          }}
        />
      </Tab.Navigator>
      <ImportadorSalud />
    </NavigationContainer>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.card,
    borderTopWidth: 0,
    height: 80,
    paddingBottom: 16,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 10,
  },
  tabLabel: { fontSize: 11, fontWeight: '600' },
  tabIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconActive: {
    backgroundColor: colors.primaryLight,
  },
  tabEmoji: { fontSize: 20 },
});
