# 02 · Features del MVP

**Qué es LicitaIA en una frase:** el área requirente captura qué necesita comprar; el sistema genera el paquete de bases en el formato estándar de la convocante, como borrador, y avisa de errores y cambios antes de que se publique.

**Principio:** apoyo, no sustitución. Todo sale como BORRADOR hasta que lo autoriza la persona competente. La IA no decide nada; las reglas son deterministas.

## Alcance vigente del MVP (actualización)
El comportamiento se acota a **generar el Anexo técnico, la Portada y el Calendario** de una **solicitud de compra**, con captura guiada, validación en tiempo real y guardado en borrador. Quedan fuera de la interfaz: evaluación de propuestas (matriz y dictamen), alertas y cambios como secciones aparte, y el asistente por solicitud (hay un solo asistente global). Las secciones de abajo conservan el diseño completo como referencia de fases futuras.

## 1. Ejemplo: "me piden 15 camionetas"

| Paso | Qué hace la persona | Qué hace el sistema |
|---|---|---|
| 1 | Crea el procedimiento y elige: licitación pública local, sin Comité, bienes | Carga la plantilla de bases generales vigente de la convocante |
| 2 | Llena la portada: dependencia, recursos, ejercicio, adjudicación, método, contrato | Valida combinaciones y avisa de campos que faltan |
| 3 | Agrega la partida: "camioneta", cantidad 15, unidad "pieza" | Propone la **plantilla de especificaciones de vehículos** (motor, transmisión, capacidad de carga, seguridad, garantía, entrega) |
| 4 | Completa o ajusta los valores y marca los obligatorios | Alerta de marcas sin "o equivalente" y de valores atípicos |
| 5 | Captura el calendario | Calcula plazos, revisa horarios y ventana de fallo |
| 6 | Pide el paquete | Genera portada, calendario, bases generales, Anexo 1, Anexo 3 y anexos 2 a 15 en Word y PDF, con marca BORRADOR |
| 7 | Envía a revisión | Reporte de validación y flujo requirente → jurídico → autoridad |
| 8 | Corrige y vuelve a generar | Muestra **qué cambió** y qué documentos se ven afectados |

La plantilla de vehículos es una **propuesta a validar con un área requirente real**: no hay una base de camionetas entre los documentos revisados. Las dos plantillas con evidencia real son equipo de cómputo (777) y servicio profesional (775).

## 2. Módulos y features

### Módulo A · Redactar (núcleo del MVP)
| ID | Feature | Prioridad |
|---|---|---|
| A-1 | Captura guiada de la portada y datos del procedimiento (≈25 campos) | Must |
| A-2 | Captura de partidas con especificaciones en tabla (bienes) | Must |
| A-3 | Captura de requisitos de experiencia con documentos y justificación (servicios) | Must |
| A-4 | Catálogo de plantillas de especificaciones: equipo de cómputo, servicio profesional y vehículos | Must |
| A-5 | Calendario con cálculo de plazos, horarios y ventana de fallo | Must |
| A-6 | Plantilla de bases generales y anexos 2-15, **versionada y aprobada por Derecho** | Must |
| A-7 | Generación del paquete completo en Word y PDF, marca BORRADOR | Must |
| A-8 | Anexo 3 generado desde los requisitos y condicionales de la portada | Must |
| A-9 | Importar el Anexo 1 desde Word (el escaneo se lee con OCR solo como apoyo) | Should |
| A-10 | Campos condicionales: muestra, visita, anticipo, Comité | Should |

### Módulo B · Validar
| ID | Feature | Prioridad |
|---|---|---|
| B-1 | Reglas V-01 a V-17 con severidad y fundamento (ver `03`) | Must |
| B-2 | Reporte de validación: lista de alertas con enlace al campo | Must |
| B-3 | Bloqueo de envío con alertas ERROR; justificación escrita para ADVERTENCIA | Must |
| B-4 | Flujo de revisión: requirente → jurídico → autoridad, con observaciones por sección | Must |
| B-5 | Tabla de días inhábiles y convención de cómputo por convocante | Should |

### Módulo C · Cambios
| ID | Feature | Prioridad |
|---|---|---|
| C-1 | Versionado de datos y documentos; comparación entre versiones | Must |
| C-2 | Efectos en cascada: qué documentos y reglas dependen de cada dato | Must |
| C-3 | Comparar el PDF publicado contra los datos capturados | Should |
| C-4 | Comparar la ficha del SECG contra las bases (carga manual) | Should |
| C-5 | Aviso de plantilla o regla desactualizada cuando cambia la normativa | Should |
| C-6 | Avisos de plazos próximos por correo | Could |

### Módulo D · Evaluar propuestas (ya existe en el prototipo; se afina después del A, B y C)
| ID | Feature | Prioridad |
|---|---|---|
| D-1 | Registro de licitantes y carga de propuestas (PDF, Word, escaneo con OCR) | Should |
| D-2 | Matriz de requisitos por licitante y partida, resultado confirmado por una persona con evidencia por página | Should |
| D-3 | Reglas E-01 a E-06 (documentos, vigencias, aritmética, banda de precio) | Should |
| D-4 | Borrador de dictamen binario | Should |

### Transversal
| ID | Feature | Prioridad |
|---|---|---|
| T-1 | Roles y permisos (requirente, jurídico, autoridad, control interno, administrador) | Must |
| T-2 | Bitácora de solo adición con cadena de hash | Must |
| T-3 | Autenticación con segundo factor | Should |
| T-4 | Aislamiento por dependencia | Must |

## 3. Qué queda fuera del MVP
Planeación y requisiciones, junta de aclaraciones (más allá de recibir el formato), actas, Comité con votos, fallo, contratos, inconformidades, OCDS, firma electrónica, integración con SECG o RUPC, otros tipos de procedimiento. Están detallados en el SRS (`06_SRS_LicitaIA.md`) para fases futuras.

## 4. Lo que el prototipo ya tiene y lo que le falta

| Aspecto | Prototipo hoy | Para el MVP |
|---|---|---|
| Portada y calendario | No existen; 4 campos de fechas | Rehacer: ≈25 campos de portada y calendario por acto |
| Partidas | Descripción, cantidad, unidad, monto máximo | Agregar número, especificaciones en tabla y garantía |
| Requisitos | Lista plana con categoría y criterio | Para bienes: tabla por partida. Para servicios: tabla de experiencia |
| Documentos | 3 plantillas (anexo, matriz, dictamen) | Paquete completo: portada, calendario, bases generales, Anexo 1, anexos 2-15 |
| Reglas | 6, todas sin fundamento | 17 reglas de redacción con fuente y evidencia |
| Versiones y cambios | Versiona documentos; no encontré comparación entre versiones | Comparación y efectos en cascada |
| Evaluación | Matriz y dictamen funcionan | Se conserva; agregar vigencias y aritmética |
| Flujo y bitácora | Flujo por 3 roles y bitácora con hash | Se conserva |
| Datos | Un campo JSON para todo | Tablas para portada, calendario, partidas, especificaciones y requisitos |
