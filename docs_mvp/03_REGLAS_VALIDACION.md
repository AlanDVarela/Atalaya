# 03 · Reglas de validación y detección de cambios

Cada regla es **determinista** (se calcula, no se interpreta). La IA no decide ninguna. Cada una tiene una evidencia en las bases reales LPL 775 y LPL 777, o se marca como *propuesta* si no se observó.
**Estado legal:** artículos, plazos y umbrales son **POR VERIFICAR con Derecho** antes de activar cada regla.

Severidad: **ERROR** bloquea enviar a revisión · **ADVERTENCIA** exige justificación escrita · **INFO** solo informa.

## A. Reglas al redactar (módulo Redactar)

| ID | Qué revisa | Sev. | Evidencia en las bases |
|---|---|---|---|
| V-01 | **Plazo declarado = plazo calculado.** "Plazo para preparar la propuesta" contra el cómputo de publicación a apertura, con la convención de la convocante (configurable) | ERROR | Ambas bases dicen 6 días. Del 20 al 25/11 hay 5 días naturales después de la publicación y 6 contando ambos extremos; igual en 19 → 24/11. Parece que la DGA cuenta ambos extremos. **Confirmar con Derecho**; no es un error de las bases |
| V-02 | **Orden de fechas:** publicación ≤ límite de preguntas < junta < apertura < fallo | ERROR | 777: 20/11 · 23/11 · 24/11 · 25/11. 775: 19/11 · 20/11 · 23/11 · 24/11 |
| V-03 | **Acto en día hábil** según calendario de días inhábiles | ADVERTENCIA | Las fechas de ambas bases son lunes a viernes |
| V-04 | **Horario:** el registro termina 10 min antes del inicio del acto | ADVERTENCIA | 777: 12:20 → 12:30 y 13:20 → 13:30. 775: 09:50 → 10:00 y 13:20 → 13:30 |
| V-05 | **Ventana del fallo:** fecha ≤ apertura + 20 días naturales; hasta 40 solo con diferimiento registrado | ADVERTENCIA | Texto fijo del calendario ("veinte días, diferibles por otros veinte") y §4.4. Con apertura del 25/11, la ventana es hasta el 15/12 |
| V-06 | **Consistencia entre apariciones:** fecha de publicación y de apertura iguales en convocatoria, portada y calendario | ERROR | Coinciden en ambas bases |
| V-07 | **Identidad del procedimiento:** número y título iguales en todos los encabezados y anexos; detecta restos de otro procedimiento (copia de una base anterior) | ERROR | *Propuesta* (no se observó error; es el riesgo típico de copiar bases) |
| V-08 | **Condicionales:** muestra o visita "No aplica" ⇒ el calendario también lo indica y los anexos condicionales quedan como "no aplica" | ADVERTENCIA | Portada, calendario y §5.1/5.2 coinciden en ambas |
| V-09 | **Método de evaluación** de la portada = método del Anexo 1 | ERROR | 775: binario en ambos. 777: verificar en el Anexo 1 |
| V-10 | **Tipo de contrato y adjudicación** de la portada = Anexo 1 §7 | ERROR | 775: cerrado y "a un solo proveedor" en ambos |
| V-11 | **Fechas del contrato:** fecha final ≥ fecha de fallo; los entregables no pasan de la fecha final; la fecha final cae dentro del ejercicio (o el contrato es multianual) | ERROR | 775: 31/12/2026 aparece en §7 y en el requisito 22 |
| V-12 | **Partidas completas:** numeración consecutiva; cada partida con cantidad, unidad, especificaciones, garantía y obligaciones | ERROR | 777: partidas 1 a 8; garantías y obligaciones cubren 1-2, 3, 4 y 5-8 |
| V-13 | **Marca, modelo o tecnología propietaria sin "o equivalente"** | ADVERTENCIA | 777: partida 5 pide administración remota "iLO"; partidas 7 y 8 piden compatibilidad con UniFi Network; partida 6 con ZKBio/Biotime. El sistema marca; el área técnica justifica |
| V-14 | **Especificación copiada de una ficha concreta:** combinaciones muy específicas de valores que apuntan a un solo modelo | ADVERTENCIA | 777, partida 2: base de 700 MHz con 14 núcleos, 14 hilos y 18 MB de caché, valores poco comunes juntos. Confirmar con el área técnica |
| V-15 | **Índice de proposición = documentos obligatorios:** Anexo 3 contiene exactamente lo que exige §5.4.1 | ERROR | 775: ambos listan los mismos 18 documentos |
| V-16 | **Requisito de experiencia con documento de acreditación y justificación** (servicios) | ERROR | 775: los 8 requisitos de experiencia traen justificación y, en su mayoría, la lista de documentos que los acreditan |
| V-17 | **Texto fijo sin alterar:** las bases generales y los anexos 2-15 coinciden con la plantilla aprobada; cualquier diferencia se marca | ADVERTENCIA | Los 37 000 caracteres de los anexos 2-15 son idénticos entre ambas bases |

## B. Reglas al evaluar propuestas (módulo Evaluar)

| ID | Qué revisa | Sev. | Evidencia |
|---|---|---|---|
| E-01 | **Documentos obligatorios presentes** según el Anexo 3 (18 renglones) | ERROR | §5.4.1 y Anexo 3 |
| E-02 | **Vigencia de documentos públicos** respecto de la fecha de apertura: constancia SAT e INFONAVIT ≤ 30 días naturales; opinión IMSS 15 días hábiles (20 si es consolidado) | ERROR | §5.4.2 |
| E-03 | **Propuesta económica coherente:** subtotal + IVA = total; unitarios × cantidad = importe | ERROR | Anexo 5 (la tasa de IVA se configura; POR VERIFICAR) |
| E-04 | **Banda de precio:** más de 10 % arriba o 40 % abajo de la media de la investigación de mercado ⇒ causal para declarar desierta | ADVERTENCIA | §6.5 a |
| E-05 | **Mínimo de requisitos obligatorios cumplidos** (método binario): solvente solo si cumple todos | Cálculo | §6.3 y §6.4 III |
| E-06 | **Partidas parciales:** si una partida no cumple, se desecha solo esa partida | Cálculo | §6.6 |

## C. Detección de cambios (módulo Cambios)

| ID | Qué detecta | Cuándo avisa |
|---|---|---|
| C-01 | **Cambio entre versiones** de un documento o de los datos: muestra qué campo cambió, quién y cuándo | Al guardar una versión nueva |
| C-02 | **Efectos en cascada:** si cambia un dato, lista los documentos y reglas afectados (ej.: mover la apertura cambia calendario, plazo, ventana de fallo y encabezados) | Al guardar |
| C-03 | **Publicado ≠ capturado:** se sube el PDF publicado y se compara con los datos del sistema (fechas, partidas, cantidades, método) | Al subir el PDF |
| C-04 | **SECG ≠ bases:** se pega o sube la información del SECG y se compara con las bases | Al comparar |
| C-05 | **Plantilla desactualizada:** una plantilla o regla trae vigencia; cuando se carga una reforma, avisa qué procedimientos en borrador la usan | Al cargar la reforma |
| C-06 | **Plazo por vencer:** límite de preguntas, apertura, fallo, orden de compra (10 días hábiles) y garantía | 3 días y 1 día antes |

**Caso real de C-04 (LPL 777):** la ficha del SECG lista las cantidades 38, 15, 73, 1, 1, 5 y 7 (2+5), que coinciden con el Anexo 1. Pero muestra el fallo el 18/12/2026, que cae 23 días naturales después de la apertura (25/11), fuera de la ventana de 20 días. Es válido solo con diferimiento (V-05). *Dato obtenido de un resumen automático de la página: verificar directamente en el SECG.*

## D. Lo que las reglas no cubren
- Si una especificación técnica es adecuada o suficiente (decide el área técnica).
- Interpretación jurídica de un caso ambiguo (decide Derecho).
- Firmas, sellos y folios en papel (se confirman a mano en el acto).
