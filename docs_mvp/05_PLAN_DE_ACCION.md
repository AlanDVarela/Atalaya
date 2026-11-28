# 05 · Plan de acción hacia el MVP

**Meta del MVP:** un usuario de una dependencia captura un procedimiento y obtiene el paquete de bases en formato estándar (borrador) con un reporte de errores y cambios, probado contra dos bases reales (LPL 775 y LPL 777).

Las semanas son relativas: hay que alinearlas con el calendario del PAP (no tengo las fechas de entrega).

## Reparto
| Persona | Responsabilidad en el MVP |
|---|---|
| Alan (Software) | Construcción: datos, captura, generación, reglas, versiones |
| Alfonso y Karla (Derecho) | Aprobar plantillas (bases generales y anexos), confirmar reglas y artículos, resolver los puntos "por confirmar" |
| Braulio (Negocios) | Conseguir un usuario real, entrevista y medición de tiempos, validación de la propuesta de valor |
| Yael (Ciberseguridad) | Revisar roles, bitácora, carga de archivos y aviso de privacidad antes de probar con usuarios |

## Fases

| Fase | Entregable | Criterio de terminado |
|---|---|---|
| **0 · Decisiones e insumos** (esta semana) | Alcance confirmado; insumos recibidos (ver abajo); nombre del producto resuelto | Alcance firmado por el equipo |
| **1 · Datos y captura** | Modelo de datos del MVP; captura de portada, calendario, partidas y especificaciones; captura de requisitos de experiencia | Se capturan los datos de 775 y 777 completos |
| **2 · Generación del paquete** | Plantillas de bases generales y anexos 2-15; generación en Word y PDF con marca BORRADOR; Anexo 3 automático | La generación coincide con los textos fijos de las bases reales (diferencia cero) |
| **3 · Validación** | Reglas V-01 a V-17 con reporte, bloqueo y justificación | El sistema marca los hallazgos de `CASO_LPL_777_2026.md` y no alerta sobre las verificaciones correctas |
| **4 · Versiones y cambios** | Comparación entre versiones, efectos en cascada, flujo de revisión | Mover la fecha de apertura lista los 5 elementos afectados |
| **5 · Prueba con usuario** | Prueba con una persona del área requirente o de la DGA | Tiempo de captura medido y comparado con su proceso actual; lista de problemas |
| **6 · Evaluar propuestas** (si hay tiempo) | Reglas E-01 a E-06 sobre el módulo del prototipo | Se evalúan propuestas de ejemplo con vigencias y aritmética |

## Pruebas de aceptación (con documentos reales)
1. **Reproducción:** capturar los datos de LPL 775 y LPL 777 y generar el paquete; los ≈25 campos de portada y calendario salen iguales.
2. **Texto fijo:** bases generales y anexos 2-15 generados = plantilla aprobada (diferencia cero).
3. **Hallazgos:** con los datos de 777 el sistema marca V-05, V-13 (iLO, UniFi, ZKBio) y V-14; con los de 775 y 777 no marca V-02, V-04, V-06 ni V-08, y con los de 775 tampoco V-15.
4. **Cambios:** modificar la apertura y verificar la lista de efectos.
5. **Usuario:** una persona real completa un procedimiento sin ayuda del equipo (depende de conseguir acceso).

## Insumos que hacen falta
| Insumo | Para qué | Quién |
|---|---|---|
| Anexo 1 de 775 y 777 **en Word** (no escaneado) | Probar la importación y las reglas V-09 a V-14 | Alan / Braulio (vía DGA o DIF) |
| Bases de otras convocantes (Zapopan, Guadalajara, un organismo) | Ver si el formato se repite fuera de la DGA | Alan |
| Una base **con Comité**, una **con muestras** y una **con visita de campo** | Definir los cambios condicionales sin inventarlos | Alan / Derecho |
| Acta de junta aclaratoria de 777 (`junta aclaratoria LPL777-2026.pdf` en el SECG) | Ver el formato de actas y de respuestas | Alan |
| Calendario de días inhábiles del Estado | Regla V-03 | Derecho |
| Propuestas reales (o anonimizadas) | Módulo Evaluar | Braulio |
| Plantilla oficial de las bases en Word | Comparar con nuestra plantilla | Derecho |

## Decisiones pendientes para el equipo
1. ¿Cuántos tipos de bien tendrán plantilla de especificaciones en el MVP? Propuesta: cómputo, servicio y vehículos.
2. ¿Quién valida la plantilla de vehículos? Se necesita un área requirente real.
3. ¿Se conserva el módulo Evaluar en el alcance de entrega o queda como fase siguiente?
4. Nombre del producto: ya existe licitaia.mx (lado proveedor).

## Riesgos
| Riesgo | Mitigación |
|---|---|
| No conseguir un usuario real a tiempo | Probar con las dos bases públicas y documentar la limitación |
| El formato cambia por convocante | Plantillas como datos versionados; empezar solo con la DGA |
| Una regla sin sustento jurídico genera falsas alertas | Cada regla con fundamento y estado "verificada por Derecho"; las no verificadas salen como INFO |
| Texto fijo desactualizado por una reforma | Vigencia por plantilla y aviso C-05 |
| Alcance | Fases 1 a 5 son el compromiso; la 6 es opcional |

## Pendientes legales (Derecho)
Confirmar la convención para contar el plazo de preparación (V-01), la ventana del fallo y el diferimiento (V-05), el criterio sobre marcas y tecnologías propietarias (V-13), los artículos citados al pie de cada página y la vigencia de la ley consolidada.
