# Importar datos de Salud sin cuenta de pago

HealthKit exige una cuenta Apple Developer de pago (99 $/año): con un *personal
team* gratuito Xcode no puede generar el perfil con ese entitlement. Mientras
tanto, la app **Atajos** sí lee Salud sin ningún entitlement, y le pasa los
datos a GymTracker por un enlace `gymtracker://`.

```
Apple Watch → Salud → app Atajos → gymtracker://import?data=… → GymTracker
```

## Formato del enlace

```
gymtracker://import?data=<JSON codificado en URL>
```

El JSON es un array de entrenamientos (o un objeto suelto). Claves aceptadas:

| Campo | Claves válidas | Obligatorio |
|---|---|---|
| Inicio | `i`, `inicio`, `start` | **sí** |
| Fin | `f`, `fin`, `end` | no |
| Calorías | `c`, `kcal`, `calorias` | no |
| FC media | `fc`, `hr` | no |
| FC máxima | `fcMax`, `hrMax` | no |
| Fuente | `src`, `fuente` | no |

**Pon todos los valores entre comillas**, incluso los números. Si un campo
viene vacío, `"c":""` sigue siendo JSON válido mientras que `"c":,` rompe el
parseo entero. El parser ya tolera `"420"`, `"420,5"`, `"1.234,5"` y `"420 kcal"`.

Las fechas: usa **ISO 8601** en el atajo. El parser también acepta
`19/8/2026, 18:30` (formato español) y timestamps Unix, pero ISO es lo fiable.

## El atajo, paso a paso

Atajos → **+** → añade estas acciones en orden:

**1. Buscar Entrenamientos** *(categoría Salud)*
- Filtro: `Tipo` · `es` · `Entrenamiento de fuerza tradicional`
- Ordenar por `Fecha de inicio`, `Más reciente primero`
- Activa `Obtener sólo los primeros` = `1`

**2. Repetir con cada elemento** *(Scripting)* — sobre `Entrenamientos`

Dentro del bucle:

**2a. Formatear fecha** → Fecha: `Elemento del repetidor` ▸ propiedad
`Fecha de inicio`. Formato: `ISO 8601`.
Después, **Definir variable** → nombre `Inicio`.

**2b. Formatear fecha** → propiedad `Fecha de finalización`, formato `ISO 8601`.
**Definir variable** → `Fin`.

**2c. Texto** — escribe exactamente esto, insertando las variables donde van:

```
{"i":"Inicio","f":"Fin","c":"Energía activa","src":"Apple Watch"}
```

`Inicio` y `Fin` son las variables de los pasos anteriores. `Energía activa`
es una propiedad del `Elemento del repetidor` (tócalo y elige la propiedad).

**2d. Añadir a variable** → nombre `Filas`.

Fin del bucle.

**3. Combinar texto** — entrada `Filas`, separador `Personalizado` = `,`

**4. Texto** → `[TextoCombinado]` (los corchetes a mano, dentro la salida del paso 3)

**5. Codificar URL** — entrada: el texto del paso 4

**6. Abrir URL** → `gymtracker://import?data=TextoCodificado`

## Automatizarlo

Atajos → pestaña **Automatización** → **+** → **Entrenamiento** → `Al finalizar`
→ tipo `Entrenamiento de fuerza tradicional` → ejecuta el atajo anterior.
Desactiva *Preguntar antes de ejecutar* para que salga solo al cerrar el entreno
en el Watch.

## Probarlo sin Watch

Pega esta URL en Notas, tócala, y debería abrirse GymTracker con el modal de
confirmación (430 kcal, 131 ppm, 1 h 15 min):

```
gymtracker://import?data=%5B%7B%22i%22%3A%222026-08-20T18%3A00%3A00Z%22%2C%22f%22%3A%222026-08-20T19%3A15%3A00Z%22%2C%22c%22%3A%22430%22%2C%22fc%22%3A%22131%22%2C%22src%22%3A%22Prueba%20manual%22%7D%5D
```

Si no abre nada, la app no tiene aún el esquema `gymtracker` registrado:
reinstálala desde Xcode.

## Frecuencia cardíaca (opcional)

El workout de Atajos no expone la FC media directamente. Para añadirla, dentro
del bucle: **Buscar muestras de salud** con tipo `Frecuencia cardíaca` acotada
al rango del entreno → **Calcular estadísticas** → `Media` → mete el resultado
en el campo `"fc"` del paso 2c.

## Notas

- El histórico anterior no lo trae la automatización. Para un volcado único:
  Salud → perfil → *Exportar todos los datos* → filtrar los
  `HKWorkoutActivityTypeTraditionalStrengthTraining` del `export.xml`.
- Los duplicados se detectan por inicio + fuente: reimportar el mismo entreno
  no crea filas repetidas, sale como «ya estaba».
- Con cuenta gratuita la app caduca a los **7 días** y hay que reinstalarla
  desde Xcode.
