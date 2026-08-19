# Informe de GymTracker — qué cambiaría

Revisión completa de los ~2.500 loc de `App.js` + `src/`.

> **Estado: 21 de 22 aplicados** en la rama `mejoras-informe`.
> Queda pendiente el **21** (Team ID), que necesita que decidas con qué cuenta
> de Apple quieres firmar. El resto está hecho, con 36 tests y linter en verde.
>
> Sin verificar en ejecución: `xcode-select` apunta fuera de Xcode en este Mac,
> así que no se pudo arrancar el simulador. Ver nota al final.

---

## 🔴 Riesgo de perder datos

### 1. La app entera está sin commitear
`git log` tiene un único commit, *Initial commit*, con la plantilla de Expo.
Todo `src/` (7 pantallas, storage, tema) está **sin trackear**. Un `git clean`
o un borrado accidental se lleva el proyecto completo.

Además `.gitignore` excluye `/ios`, así que los cambios que se hagan a mano en
`Info.plist` o en el `.xcodeproj` no están versionados y desaparecen en un
`prebuild`. Por eso el esquema `gymtracker` lo puse también en `app.json`.

**Es lo primero que haría, antes que cualquier otra cosa de esta lista.**

### 2. Un entrenamiento a medias se pierde entero
[EntrenarScreen.js](src/screens/EntrenarScreen.js) mantiene las series sólo en
`useState`. Si durante la sesión te llaman, el móvil se bloquea y iOS descarta
la app, o le das a «atrás» sin querer, **se pierde todo lo tecleado**. No hay
borrador en disco ni confirmación al salir.

En una app de gimnasio esto es lo más grave de la lista: estás 60-90 minutos
metiendo datos y no se persiste nada hasta el botón final.

### 3. No se puede editar ni borrar un entrenamiento pasado
`storage.js` tiene `deleteRutina` y `deleteGimnasio`, pero **no existe
`deleteEntrenamiento`**, y el Historial es de sólo lectura. Si te equivocas en
un peso, ese dato queda para siempre y contamina la gráfica de Progreso.

### 4. Datos de demo mezclados con los reales
[App.js:48](App.js#L48) — `seedData()` inyecta 3 rutinas y 8 sesiones falsas si
no hay entrenamientos. Corre en cada arranque, así que si algún día te quedas a
cero, **reaparecen**. Tus rutinas reales (Push/Pull/Piernas) son las sembradas,
y las gráficas de Progreso mezclan sesiones inventadas con las tuyas.

---

## 🟠 Bugs

### 5. Renombrar un ejercicio le borra todo el histórico
El fallo más silencioso de la app. Los ejercicios se cruzan **por nombre**, no
por id:

- [EntrenarScreen.js:40](src/screens/EntrenarScreen.js#L40) — `x.nombre === ej.nombre`
- [ProgresoScreen.js:61](src/screens/ProgresoScreen.js#L61) — agrupa por `ej.nombre`

Pero [DetalleRutinaScreen](src/screens/DetalleRutinaScreen.js) **sí deja
renombrar**. En cuanto cambias «Press banca» por «Press de banca»:

- desaparece el «Últ. sesión →» de esa ficha,
- Progreso muestra **dos ejercicios distintos**, cada uno con media historia.

Lo mismo con las rutinas: `entrenamientos` guarda `rutinaNombre` como copia, así
que renombrar una rutina parte su historial en dos. Y con los gimnasios.

Cada `ejercicio` ya tiene `id`. Es cuestión de cruzar por ahí y quedarse el
nombre sólo para mostrar.

### 6. El filtro de gimnasio de Progreso se desincroniza
[ProgresoScreen.js:36-52](src/screens/ProgresoScreen.js#L36) — `cargar` está en
un `useCallback` con dependencias `[]` pero lee `gimnasioFiltro` dentro. Se
queda con el valor del primer render (`null`) para siempre.

Resultado: filtras por «Gimnasio 2», te vas a Historial, vuelves → el chip sigue
marcado en «Gimnasio 2» pero la lista muestra **todos** los gimnasios.

### 7. Volver a Progreso te resetea la selección
[ProgresoScreen.js:79](src/screens/ProgresoScreen.js#L79) — `buildRutinaEjercicios`
hace `setRutinaSeleccionada(rutinas[0])` siempre. Cada vez que la pestaña recupera
el foco te devuelve a la primera rutina y al primer ejercicio.

### 8. `crearId()` puede repetir ids
[storage.js:3](src/storage.js#L3) — `Date.now().toString()`. Dos pulsaciones
rápidas en el mismo milisegundo dan el mismo id, y `saveRutina` machaca por id.
Poco probable, trivial de blindar con un sufijo aleatorio.

### 9. Se guardan entrenamientos vacíos
`guardar()` no comprueba que haya alguna serie. Le das al botón nada más entrar
y queda una sesión con 0 series contando como día entrenado en el calendario.

---

## 🟡 Modelo de datos

### 10. Lectura-modifica-escribe sin protección
Todos los `save*` de `storage.js` leen el array entero, lo mutan y lo reescriben.
Dos escrituras solapadas pierden una. Hoy no pasa porque nada es concurrente,
pero es el tipo de cosa que revienta al añadir sincronización.

### 11. Todo el histórico se carga entero en cada pantalla
`getEntrenamientos()` deserializa el JSON completo en cada `useFocusEffect`. Con
un año de entrenos es un blob grande parseándose varias veces por navegación.

### 12. Progreso sólo mide peso máximo
La gráfica usa `pesoMax` y descarta las repeticiones. Pero `EntrenarScreen`
**ya calcula volumen** (`peso × reps`) para colorear las series. Dos nociones
distintas de «progreso» conviviendo. 3×10 con 60 kg vale más que 1×1 con 65, y
la gráfica dice lo contrario.

---

## 🟢 UX

### 13. El modal de gimnasio salta siempre
`gimModal` arranca en `true`: cada vez que empiezas a entrenar hay que elegir
gimnasio antes de ver nada. Casi siempre es el mismo — recordar el último y
dejar el cambio a un toque sería menos fricción.

### 14. Accesibilidad: cero
Ningún `accessibilityLabel` en toda la app. Los iconos son emoji dentro de
`<Text>`, así que VoiceOver lee «cesto de papeles» en vez de «eliminar rutina».
Los `TouchableOpacity` tampoco declaran `accessibilityRole`.

### 15. Etiquetas de la gráfica ilegibles con muchas sesiones
[ProgresoScreen.js:205](src/screens/ProgresoScreen.js#L205) — una etiqueta por
sesión, se amontonan pasadas ~8. Y `react-native-chart-kit` lleva tiempo sin
mantenimiento activo.

### 16. Sin buscador ni filtro por fecha en Historial
La lista es cronológica pura. Encontrar «aquel día que hice 80 kg» obliga a
scrollear.

---

## ⚪ Mantenimiento

### 17. El design-system existe pero el código lo ignora
Hay 13 ficheros en `design-system/` (tokens de color, tipografía, espaciado) y
el código no los usa. Peor: los modales tienen los colores **hardcodeados**
(`#5B4FE8`, `#888`, `#EEEEEE`, `#1A1A1A`) en vez de `colors.*` — mismo bloque
copiado en RutinasScreen, DetalleRutinaScreen y EntrenarScreen. Cambiar el
morado obliga a tocar cuatro sitios y a acordarse de los cuatro.

### 18. Modales duplicados
El modal «Renombrar» de RutinasScreen y el de DetalleRutinaScreen son idénticos
salvo el título. Un `<ModalRenombrar>` compartido quita ~60 líneas repetidas.

### 19. Sin tests ni linter
No hay `jest`, ni `eslint`, ni un script de `test` en `package.json`. La suite
que escribí para `salud.js` vive fuera del repo, en el scratchpad.

### 20. Conflicto de dependencias sin resolver
`react-native-screens@4.25.0` pide `react-native >= 0.82` y tienes `0.81.5`.
Cualquier `npm install` limpio falla; hay que ir con `--legacy-peer-deps`. O se
fija `react-native-screens` a una versión compatible con RN 0.81, o se sube RN.

---

## 📱 iOS / build

### 21. Team ID descuadrado
`project.pbxproj` dice `DEVELOPMENT_TEAM = 4U66HS9WHJ`, pero el certificado
instalado en el iPhone es `YJV85SZH5Y`. Son cuentas distintas; conviene dejar
una sola antes de pelearse con firmas.

### 22. Restos de la plantilla en Info.plist
Sigue el esquema `com.anonymous.GymTracker` cuando el bundle id es
`com.esterly.gymtracker`. Y `LSMinimumSystemVersion` pone `12.0` mientras el
target real es `15.1`.

---

## Por dónde empezaría

| Orden | Puntos | Por qué |
|---|---|---|
| 1º | **1** | Sin git, cualquier error posterior es irreversible |
| 2º | **2, 3** | Son los que te hacen perder trabajo de verdad |
| 3º | **5, 6** | Bugs que corrompen datos en silencio |
| 4º | **4, 9** | Limpian el histórico antes de construir encima |
| 5º | resto | Ya es pulido |

El **5** es el que más recomiendo mirar pronto: no da error, no se nota, y
cuanto más tiempo pase más historial hay que reconstruir a mano.

---

## Antes de probarlo en el iPhone

1. **Reinstalar desde Xcode.** Cambiaron el esquema de URL y las versiones de
   librerías con parte nativa (`react-native-screens`, `safe-area-context`,
   `svg`). Los Pods ya están regenerados, pero hace falta compilar de nuevo.

2. **No se pudo verificar en ejecución.** `xcode-select` de este Mac no apunta
   a Xcode, así que no hubo forma de arrancar el simulador. Se arregla con:

   ```
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```

   Lo verificado es: 36 tests de la lógica pura, linter sin avisos y el bundle
   de iOS construyéndose entero. Nada de eso prueba que las pantallas se vean
   bien en el móvil.

3. **`async-storage` se dejó a propósito en 3.0.2.** Expo espera la 2.2.0, pero
   bajar de versión mayor la capa de almacenamiento con tus entrenamientos
   dentro es más arriesgado que el problema que resolvería. Si algún día da
   guerra, ése es el sitio donde mirar.
