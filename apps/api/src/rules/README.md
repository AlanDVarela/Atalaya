# Motor de reglas

Revisa los datos capturados de un procedimiento y devuelve **alertas** antes de enviar a revisión. Es **determinista**: calcula, no interpreta. La IA no decide ninguna regla.

> Las reglas V-xx de [docs_mvp/03_REGLAS_VALIDACION.md](../../../../docs_mvp/03_REGLAS_VALIDACION.md) son el catálogo objetivo. Hoy el prototipo implementa un subconjunto (`REQ-001` a `REQ-006`). Este documento explica cómo funciona el motor y cómo se llega de una cosa a la otra.
>
> **Estado legal:** artículos, plazos y umbrales de cada regla están **POR VERIFICAR con Derecho** antes de activarla.

## 1. Qué hace

```
datos del procedimiento (JSON validado con Zod)
        │
        ▼
  evaluar(datos, reglas)   ← reglas.json (datos, no código)
        │
        ▼
  Alerta[] = { reglaId, severidad, mensaje, fundamento, paso? }
```

- Código: [evaluador.ts](evaluador.ts). Catálogo: [reglas.json](reglas.json).
- `evaluar` es una función pura: mismos datos, mismas alertas. No toca la base de datos ni la red.
- El tipo `Alerta` vive en `@licitaia/shared` (`packages/shared/src/index.ts`).

## 2. Severidades

| Severidad | Efecto |
| --- | --- |
| **ERROR** | Bloquea enviar a revisión. |
| **ADVERTENCIA** | Exige una justificación escrita de quien tiene el permiso (jurídico). |
| **INFO** | Solo informa. *(Definida en el catálogo V-xx; el tipo `Severidad` del prototipo hoy solo tiene ERROR y ADVERTENCIA.)* |

Una regla sin sustento jurídico confirmado **no se activa como ERROR**: sale como INFO hasta que Derecho la marque como verificada.

## 3. Formato de una regla

```json
{
  "id": "REQ-005",
  "descripcion": "Las fechas deben seguir el orden publicación < aclaraciones < apertura < fallo",
  "severidad": "ERROR",
  "fundamento": null,
  "check": { "tipo": "ordenFechas", "rutas": ["fechas.publicacion", "fechas.aclaraciones", "fechas.apertura", "fechas.fallo"] }
}
```

| Campo | Significado |
| --- | --- |
| `id` | Identificador estable. Nunca se reutiliza. |
| `descripcion` | Texto que ve el usuario; debe decir qué corregir. |
| `severidad` | Ver sección 2. |
| `fundamento` | Artículo o cláusula que sustenta la regla. `null` = sin confirmar. |
| `check` | Qué se verifica; ver sección 4. |

## 4. Verificaciones disponibles (`check.tipo`)

| Tipo | Se cumple cuando… |
| --- | --- |
| `noVacio` | el valor en `ruta` existe y no está en blanco |
| `minItems` | la lista en `ruta` tiene al menos `min` elementos |
| `cadaItem` | todo elemento que cumpla `si` tiene `noVacio` en el campo indicado |
| `partidasConRequisitoTecnico` | hay partidas y al menos un requisito de categoría TÉCNICO (o no hay partidas) |
| `ordenFechas` | las fechas en `rutas` están en orden estricto creciente (si falta alguna, no se juzga el orden: lo cubre la captura) |
| `textoRestrictivo` | ningún elemento de `ruta` menciona "marca/modelo" sin decir "equivalente" |

## 5. Reglas implementadas hoy y su equivalencia

| Prototipo | Qué revisa | Catálogo objetivo |
| --- | --- | --- |
| REQ-001 | Objeto capturado | (captura) |
| REQ-002 | Al menos una partida | V-12 (parcial) |
| REQ-003 | Requisito obligatorio con criterio de evaluación | V-16 (parcial) |
| REQ-004 | Partidas con requisito técnico | V-12 (parcial) |
| REQ-005 | Orden de fechas | V-02 (parcial: falta el límite de preguntas y la junta) |
| REQ-006 | Marca/modelo sin "o equivalente" | V-13 (parcial) |

Pendientes de implementar: V-01, V-03, V-04, V-05, V-06 a V-11, V-14, V-15, V-17.

## 6. Cómo agregar una regla

1. **Definir en el catálogo** (`docs_mvp/03_REGLAS_VALIDACION.md`): ID, qué revisa, severidad y fundamento. Sin esto no se programa.
2. Si es una verificación nueva, agregar un `tipo` a la unión `Check` y su `case` en `cumple()`.
3. Agregar la regla a `reglas.json` con `fundamento` o `null`.
4. Escribir **dos pruebas**: un caso que la dispara y otro correcto que no. Las pruebas viven en `apps/api/tests/`.
5. Si depende de un valor que cambia con la ley o la convocante (días inhábiles, tasa de IVA, convención de conteo de plazos), **ponerlo como dato configurable**, no en el código.
6. Pedir validación a Derecho antes de subirla a ERROR.

## 7. Reglas que necesitan más que `get(ruta)`

Varias reglas V-xx piden cálculos que el motor aún no tiene. Para agregarlas sin volver el motor un `if` gigante:

| Necesidad | Reglas | Diseño propuesto |
| --- | --- | --- |
| Aritmética de fechas con calendario de días inhábiles | V-01, V-03, V-05, V-11 | Servicio `calendario` con la lista de días inhábiles como dato; `check` nuevos `plazoCalculado`, `diaHabil`, `ventanaDias` |
| Comparar entre varias apariciones del mismo dato | V-06, V-07, V-09, V-10 | `check` `igualEntre` con lista de rutas |
| Comparar contra la plantilla aprobada | V-17 | Diferencia de texto contra la versión de plantilla con vigencia |
| Heurística sobre texto | V-13, V-14 | Lista de marcas y tecnologías como dato; V-14 solo como ADVERTENCIA |
| Verificar con el texto de un PDF | C-03, C-04 | Fuera del motor: usa el texto extraído por página (ver módulo de IA) |

## 8. Pruebas de aceptación del motor

Con documentos reales (ver "Pruebas de aceptación" en `docs_mvp/05_PLAN_DE_ACCION.md`):

- Con los datos de **LPL 777** debe marcar V-05, V-13 (iLO, UniFi, ZKBio) y V-14.
- Con los datos de **LPL 775** y **LPL 777** no debe marcar V-02, V-04, V-06 ni V-08.
- Con los de **LPL 775** tampoco V-15.
- Una regla nueva nunca se acepta sin su caso positivo y su caso negativo.

## 9. Lo que el motor NO hace

- No decide si una especificación técnica es adecuada (decide el área técnica).
- No interpreta jurídicamente un caso ambiguo (decide Derecho).
- No confirma firmas, sellos ni folios en papel.
- No usa IA para decidir. El asistente de IA puede **explicar** una alerta en lenguaje sencillo, pero la alerta la produce este motor.
- Solo revisa; **nunca corrige** datos en silencio.

## 10. Relación con las demás piezas

| Pieza | Relación |
| --- | --- |
| Módulo Evaluar (propuestas) | Usa reglas E-01 a E-06; es otro conjunto, con sus propios cálculos (`MatrizService`) |
| Detección de cambios (C-xx) | Compara versiones; reutiliza `evaluar` para saber qué reglas se ven afectadas |
| Asistente de IA | Contexto de apoyo: resumen de las reglas en el prompt. No las ejecuta |
