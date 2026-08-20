# Cómo probar los cambios

Guía para comprobar a mano lo que se tocó. Cada prueba dice **qué hacer** y
**qué tiene que pasar** — si no pasa eso, es un fallo.

---

## Antes de nada

Lo que se puede comprobar sin tocar el móvil:

```bash
npm test
```

36 tests de la lógica pura (parseo de fechas, emparejado con Salud, identidad
de ejercicios, métricas). Deben salir `pass 36`, `fail 0`.

```bash
npx eslint .
```

Sin salida = sin avisos.

**Ninguna de las dos cosas prueba que las pantallas se vean bien.** Para eso
hay que ejecutarla.

### Arrancar la app

Cambiaron el esquema de URL y tres librerías con parte nativa, así que **no
vale con recargar**: hay que compilar de nuevo.

```bash
npx expo run:ios
```

Si falla porque `xcode-select` apunta fuera de Xcode:

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

---

## 1. Que no se pierda un entrenamiento a medias · punto 2

El cambio de más valor y el más fácil de comprobar.

1. Rutinas → una rutina → **Empezar entrenamiento**.
2. Mete un par de series con peso y repeticiones. **No guardes.**
3. Cierra la app del todo (deslizar arriba desde el multitarea).
4. Vuelve a abrirla y entra otra vez a entrenar esa misma rutina.

**Esperado:** aviso «Entrenamiento recuperado» y todo lo tecleado en su sitio.

Prueba también salir con el botón atrás a medias: debe preguntarte antes de
irse. Y el botón rojo **Descartar entrenamiento**, que borra el borrador.

---

## 2. Renombrar sin romper el histórico · punto 5

Este es el fallo que no daba ningún error.

1. Apunta cómo se ve ahora un ejercicio en **Progreso** (por ejemplo «Press de
   banca», con su gráfica).
2. Rutinas → esa rutina → desliza el ejercicio a la derecha → **✏️** →
   cámbiale el nombre a cualquier cosa.
3. Vuelve a Progreso.

**Esperado:** un solo ejercicio, con el nombre nuevo y **toda** la gráfica de
antes.
**El fallo antiguo era:** dos ejercicios distintos, cada uno con media historia.

Lo mismo renombrando la rutina entera desde la pantalla de Rutinas.

Y dentro del entrenamiento: la línea «Últ. sesión →» debe seguir apareciendo
después de renombrar.

---

## 3. Editar y borrar entrenamientos · punto 3

En **Historial**, sobre cualquier tarjeta:

- **Deslizar a la derecha** → ✏️ → abre esa sesión con sus series precargadas.
  Cambia un peso, guarda, y comprueba que el historial lo refleja **sin crear
  una sesión nueva** ni cambiar de fecha.
- **Deslizar a la izquierda** → 🗑️ → pide confirmación y la borra.

---

## 4. Datos de ejemplo · punto 4

En **Historial** debería salir un aviso morado: «Tienes N entrenamientos de
ejemplo mezclados con los tuyos».

Dale a **Borrar**.

**Esperado:** desaparecen las 24 sesiones de muestra y las rutinas Push/Pull/
Piernas, y se conserva todo lo que hayas metido tú. El aviso ya no vuelve.

> Es irreversible. Si quieres conservarlas, ignora el aviso: no molesta más.

Comprueba además que **no vuelven a aparecer** aunque borres todos los
entrenamientos a mano.

---

## 5. El filtro de gimnasio · punto 6

1. Progreso → filtra por un gimnasio concreto.
2. Vete a Historial.
3. Vuelve a Progreso.

**Esperado:** el chip sigue marcado **y** la lista sigue filtrada, y la rutina
y el ejercicio que tenías elegidos siguen elegidos (punto 7).
**El fallo antiguo era:** chip marcado pero lista sin filtrar, y vuelta al
primer ejercicio.

---

## 6. Volumen frente a peso máximo · punto 12

En Progreso hay un selector nuevo, **Métrica**: `Peso máximo` / `Volumen`.

Cambia entre los dos: la gráfica, el subtítulo y la columna de la tabla deben
cambiar a la vez.

El volumen es Σ peso × reps. Una sesión de 3×10 con 60 kg (1800) sale por
encima de una de 1×1 con 65 kg (65), que es lo que el peso máximo ordenaba al
revés.

---

## 7. Buscador del historial · punto 16

Escribe en la caja de búsqueda. Filtra por rutina, gimnasio, nombre de
ejercicio **y por las notas de las series** — prueba a buscar `récord`, que
está en un par de sesiones de ejemplo.

Sin resultados debe salir 🔍 y «Nada coincide con "…"».

---

## 8. Gimnasio recordado · punto 13

Antes el selector de gimnasio saltaba en cada entrenamiento.

**Esperado:** la primera vez pregunta; a partir de ahí entra directo con el
último que usaste, y se cambia con el botón **Cambiar**.

---

## 9. Entrenamientos vacíos · punto 9

Empieza un entrenamiento y dale a **Guardar** sin añadir nada.

**Esperado:** «Sin series — Añade al menos una serie antes de guardar». Antes
se guardaba una sesión vacía que contaba como día entrenado en el calendario.

---

## 10. Importar desde Salud

La URL de prueba de [INTEGRACION_SALUD.md](INTEGRACION_SALUD.md), pegada en
Notas y pulsada, debe abrir GymTracker con el modal de confirmación.

Comprueba además:

- **Guardar** dos veces la misma → la segunda dice «1 ya estaba».
- Cancelar y volver a pulsar el enlace → el modal se abre otra vez limpio,
  sin arrastrar el resultado anterior.
- Los datos importados salen como chips violeta en la tarjeta del historial,
  junto a los tuyos.

---

## 11. Accesibilidad · punto 14

Ajustes → Accesibilidad → VoiceOver, y recorre la app.

**Esperado:** «Eliminar rutina Push» en vez de «cesto de papeles», y los chips
de filtro anunciados como seleccionados o no.

---

## Si algo va mal

Todo está en git. Para volver al estado anterior a estos cambios:

```bash
git checkout 5444850
```

Y para volver a lo nuevo:

```bash
git checkout main
```
