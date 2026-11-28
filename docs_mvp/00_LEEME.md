# LicitaIA Jalisco · Documentación del MVP

**Qué hace el MVP:** el área requirente captura qué necesita comprar y el sistema genera el paquete de bases en el formato estándar (borrador), revisa errores y avisa de cambios a tiempo.
**Qué no hace:** no decide, no adjudica y no emite fallos. Todo es borrador hasta que lo autoriza la persona competente.

## Lo que encontré en las dos bases reales
- Las bases de LPL 775 (servicio) y LPL 777 (bienes) comparten **el mismo texto fijo**: bases generales (secciones 1 a 20) y anexos 2 a 15, sin diferencias salvo el título. Cambian solo la portada, el calendario y el Anexo 1.
- Por eso el sistema solo necesita capturar unos 25 datos y el Anexo 1; el resto se genera desde plantillas versionadas.
- El Anexo 1 llega **escaneado**, así que el Word original es lo que el sistema debe recibir.
- Se detectan puntos que una persona debe revisar, por ejemplo marcas o tecnologías propietarias sin "o equivalente" (iLO, UniFi, ZKBio) y una fecha de fallo en el SECG fuera de la ventana de 20 días.
- Cuidado: son dos documentos de la misma convocante en días consecutivos. Falta comprobar el formato con otras convocantes.

## Documentos de esta carpeta
| Archivo | Contenido |
|---|---|
| `01_FORMATO_ESTANDAR.md` | Anatomía de las bases: qué es fijo, qué varía, datos a capturar, catálogo de anexos |
| `02_FEATURES_MVP.md` | Features por módulo (Redactar, Validar, Cambios, Evaluar), ejemplo de las 15 camionetas, qué hay y qué falta en el prototipo |
| `03_REGLAS_VALIDACION.md` | 17 reglas de redacción, 6 de evaluación y 6 de detección de cambios, cada una con su evidencia |
| `04_MODELO_DATOS_MVP.md` | 15 entidades del modelo reducido |
| `05_PLAN_DE_ACCION.md` | Fases, reparto, pruebas de aceptación, insumos y decisiones pendientes |

## Estado legal
Todo artículo, plazo y umbral es **POR VERIFICAR con Derecho** antes de activar cualquier regla.
