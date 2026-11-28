/**
 * Catálogo de plantillas de especificaciones (feature A-4). Son DATOS: se editan aquí, no en la interfaz.
 * Cada plantilla trae filas de concepto/requisito para que la persona solo complete los valores.
 *
 * Estado: "cómputo" sale del equipo de cómputo de LPL 777; "vehículos" es una PROPUESTA a validar con un área
 * requirente real (no hay una base de vehículos entre los documentos revisados).
 */
export interface PlantillaEspecificaciones {
  id: string;
  nombre: string;
  /** false = propuesta sin validar con un área requirente real. */
  validada: boolean;
  descripcionPartida: string;
  unidad: string;
  garantia: string;
  filas: { concepto: string; requisito: string; obligatorio: boolean }[];
}

export const PLANTILLAS_ESPECIFICACIONES: PlantillaEspecificaciones[] = [
  {
    id: 'computo',
    nombre: 'Equipo de cómputo',
    validada: true,
    descripcionPartida: 'Equipo de cómputo portátil',
    unidad: 'pieza',
    garantia: '',
    filas: [
      { concepto: 'Procesador', requisito: '', obligatorio: true },
      { concepto: 'Memoria RAM', requisito: '', obligatorio: true },
      { concepto: 'Almacenamiento', requisito: '', obligatorio: true },
      { concepto: 'Pantalla', requisito: '', obligatorio: true },
      { concepto: 'Gráficos', requisito: '', obligatorio: false },
      { concepto: 'Conectividad y puertos', requisito: '', obligatorio: true },
      { concepto: 'Sistema operativo', requisito: '', obligatorio: true },
      { concepto: 'Accesorios incluidos', requisito: '', obligatorio: false },
    ],
  },
  {
    id: 'vehiculos',
    nombre: 'Vehículos (propuesta por validar)',
    validada: false,
    descripcionPartida: 'Vehículo',
    unidad: 'pieza',
    garantia: '',
    filas: [
      { concepto: 'Motor', requisito: '', obligatorio: true },
      { concepto: 'Transmisión', requisito: '', obligatorio: true },
      { concepto: 'Capacidad de carga o de pasajeros', requisito: '', obligatorio: true },
      { concepto: 'Seguridad (bolsas de aire, frenos ABS)', requisito: '', obligatorio: true },
      { concepto: 'Equipamiento', requisito: '', obligatorio: false },
      { concepto: 'Plazo y lugar de entrega', requisito: '', obligatorio: true },
    ],
  },
];

/** Obligaciones de los participantes que suelen pedirse en bienes (cartas, fichas técnicas, certificados). Editables. */
export const OBLIGACIONES_SUGERIDAS = [
  'Presentar carta del fabricante o distribuidor autorizado que respalde la garantía ofertada.',
  'Presentar las fichas técnicas (datasheets) de los bienes ofertados en cada partida.',
  'Presentar los certificados de calidad o de cumplimiento de normas aplicables, cuando corresponda.',
  'Entregar los bienes en el plazo y lugar señalados en este anexo.',
];

/** Requisitos de experiencia que suelen pedirse en servicios. Editables. */
export const EXPERIENCIA_SUGERIDA = [
  { requisito: 'Experiencia mínima en servicios similares', documentos: 'Contratos o facturas de servicios similares', justificacion: 'Acreditar que el licitante ha prestado servicios de naturaleza semejante.' },
  { requisito: 'Personal con la formación requerida', documentos: 'Currículum y títulos o cédulas del personal propuesto', justificacion: 'Asegurar que el servicio lo preste personal calificado.' },
];
