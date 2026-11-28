# Pendientes del módulo de IA

Lo que NO se hizo en la iteración de IA y OCR (ver README → «Asistente de IA y OCR»).

## Siguientes iteraciones
- [x] ~~Extracción estructurada del Anexo 1 a JSON~~ → hecha como «Importar a la captura» (propuesta validada con Zod; la persona revisa y guarda). Pendiente: probarla con Claude real sobre bases reales (el extractor de prueba solo entiende el formato de los PDF de ejemplo) y medir su exactitud.
- [ ] **Sugerencia de especificaciones** por tipo de bien.
- [ ] **Explicaciones en lenguaje sencillo** de las alertas del motor de reglas (el motor produce la alerta; la IA solo la explica).
- [ ] **Streaming** de respuestas. Evaluar Sonnet (`IA_MODELO`) solo si Haiku se queda corto.
- [ ] Usar el OCR también en las **propuestas de licitantes** (hoy `escaner-ilegible.pdf` pide captura manual).

## Asistente general (RAG): límites conocidos
- [ ] **Recuperación por palabras, no por significado:** una pregunta con otras palabras que el texto (p. ej. «costo» vs «monto máximo») puede no traer el fragmento correcto. Mejora: embeddings + `pgvector` (requiere un proveedor de embeddings, p. ej. Voyage).
- [ ] No indexa aún la matriz de evaluación ni las propuestas de los licitantes (solo procedimientos, documentos, archivos e historial).
- [ ] Probarlo con Claude real y medir si responde bien con las preguntas sugeridas (en modo `mock` solo devuelve el fragmento más parecido).

## Pendiente de verificar
- [ ] **Precios** en `apps/api/src/config/precios-ia.json`: coinciden con la referencia de Anthropic consultada al desarrollar; confirmarlos contra la página de precios antes de confiar en el tope.
- [ ] **Prueba manual real** (`apps/api/tests/ia.manual.test.ts`): no se ejecutó (requiere `ANTHROPIC_API_KEY` y los PDF `Base-2026-11-19.pdf` / `Base-2026-11-20.pdf` en `apps/api/tests/fixtures/`). Imprime el `usage` y el costo.
- [ ] **OCR sobre la base real** del 20-nov (páginas 24 a 30): la prueba existe y se activa sola al copiar el PDF a `tests/fixtures/`.

## Decisiones tomadas
- Rutas `/archivos/...` en lugar de `/documentos/:id/ocr` (chocaban con los documentos generados).
- `IA_MODO` por defecto `mock`; `/ia/redactar` (borrador del anexo) sigue con `LLM_PROVIDER=mock`.
- Caché de respuestas por dependencia + hash de los documentos + pregunta + modelo.
- El tope de gasto reserva el costo máximo estimado antes de llamar (con candado) y lo ajusta con el `usage` real.
- Haiku 5.5 se llama con `thinking: disabled` y `effort: low` (si no, el razonamiento consume los 700 tokens de respuesta).
