import { LEGAL } from '@licitaia/shared';

/** Texto de trabajo. Nada de esto es definitivo: lo debe validar el área jurídica y la unidad de transparencia. */
export const AVISO_BORRADOR = 'BORRADOR – validar con área jurídica y unidad de transparencia';
export interface Seccion { titulo: string; cuerpo: string[] }

export const TERMINOS_VERSION = LEGAL.TERMINOS.version;
export const PRIVACIDAD_VERSION = LEGAL.PRIVACIDAD.version;
export const fechaLegal = (d: keyof typeof LEGAL) => new Date(`${LEGAL[d].fecha}T12:00:00`).toLocaleDateString('es-MX', { dateStyle: 'long' });

export const TERMINOS: Seccion[] = [
  { titulo: '1. Dependencia operadora', cuerpo: ['Atalaya es operada por [POR DEFINIR: nombre de la dependencia o unidad responsable], en adelante «la Institución».'] },
  { titulo: '2. Usuarios autorizados', cuerpo: ['Solo pueden usar Atalaya las personas servidoras públicas a quienes la Institución les haya dado de alta con una cuenta personal y un rol. No hay acceso para el público en general.'] },
  { titulo: '3. Uso exclusivamente oficial', cuerpo: ['La plataforma se usa únicamente para las funciones oficiales de preparación y revisión de solicitudes de compra. Queda prohibido usarla para fines personales, comerciales o ajenos al cargo.'] },
  { titulo: '4. Credenciales personales', cuerpo: ['Tu cuenta es personal e intransferible. No compartas tu contraseña, no dejes tu sesión abierta sin vigilancia y avisa de inmediato si sospechas que alguien más la usó (Ajustes → Ayuda y soporte → Reportar incidente).'] },
  { titulo: '5. Registro y auditoría de la actividad', cuerpo: ['Tu actividad queda registrada y puede ser auditada: inicios y cierres de sesión, consultas, modificaciones, descargas y el uso de funciones de IA. El registro no se puede alterar. Úsalo sabiendo que cada acción deja huella a tu nombre.'] },
  { titulo: '6. Confidencialidad', cuerpo: ['La información de las solicitudes puede estar clasificada como pública, reservada o confidencial [POR DEFINIR: criterios de clasificación]. Debes guardar reserva de lo que consultes y no difundirlo fuera de los canales oficiales.'] },
  { titulo: '7. Responsabilidad por mal uso', cuerpo: ['El mal uso de la plataforma o de la información puede dar lugar a la suspensión de la cuenta y a las responsabilidades administrativas o de otro tipo que correspondan [POR DEFINIR: normativa aplicable].'] },
  { titulo: '8. Dispositivos personales (BYOD)', cuerpo: ['Si usas un equipo personal, debes mantenerlo actualizado y con bloqueo de pantalla, no guardar documentos de la plataforma en él sin autorización y cerrar la sesión al terminar [POR DEFINIR: política de la Institución].'] },
  { titulo: '9. Alta y baja de usuarios', cuerpo: ['La Institución da de alta, cambia de rol o da de baja las cuentas. Al dejar el cargo o cambiar de funciones, tu acceso se desactiva o se ajusta. Las cuentas desactivadas no se borran, para conservar la bitácora.'] },
  { titulo: '10. Disponibilidad y soporte', cuerpo: ['Se procura que la plataforma esté disponible, pero no se garantiza un horario sin interrupciones [POR DEFINIR: niveles de servicio]. Para dudas o fallas, usa la mesa de ayuda (Ajustes → Ayuda y soporte).'] },
  { titulo: '11. Cambios a estos términos', cuerpo: ['Si estos términos cambian, se publicará una nueva versión y se te pedirá aceptarla otra vez antes de seguir usando la plataforma.'] },
];

export const PRIVACIDAD_CORTO: Seccion[] = [
  { titulo: 'Quién es responsable', cuerpo: ['[POR DEFINIR: dependencia responsable del tratamiento y su domicilio].'] },
  { titulo: 'Qué datos tuyos usamos', cuerpo: ['Tu identidad (nombre, correo institucional, cargo, dependencia y rol), datos de tu dispositivo y conexión (navegador, sistema y dirección IP) y la bitácora de lo que haces en la plataforma.'] },
  { titulo: 'Para qué', cuerpo: ['Para identificarte, darte acceso según tu rol, proteger la plataforma, auditar el uso de información oficial y darte soporte.'] },
  { titulo: 'Con quién se comparten', cuerpo: ['No se venden ni se usan para publicidad. Pueden compartirse con autoridades que lo requieran por ley y, si usas funciones de IA, el texto y los documentos que consultes se envían al proveedor del modelo [POR DEFINIR: proveedor y condiciones].'] },
  { titulo: 'Tus derechos', cuerpo: ['Puedes pedir acceso, rectificación, cancelación u oposición (derechos ARCO) desde Ajustes → Mis datos, o con la unidad de transparencia: [POR DEFINIR: contacto].'] },
];

export const PRIVACIDAD_INTEGRAL: Seccion[] = [
  { titulo: '1. Responsable del tratamiento', cuerpo: ['[POR DEFINIR: nombre, domicilio y datos de contacto de la dependencia responsable].'] },
  { titulo: '2. Datos personales que se recaban', cuerpo: [
    'Identidad: nombre, correo institucional, cargo, dependencia, rol y, si el administrador la carga, fotografía de perfil.',
    'Dispositivo y conexión: navegador, sistema operativo y dirección IP de cada sesión. La plataforma no solicita tu ubicación por GPS; la dirección IP podría permitir inferir una ubicación aproximada.',
    'Bitácoras de actividad: inicios y cierres de sesión, consultas, modificaciones, descargas, uso de funciones de IA y acciones de administración, con fecha y hora.',
    'Preferencias de uso y trámites que tú registres (derechos ARCO, reportes de incidente, soporte).',
    'No se recaban datos personales sensibles [POR DEFINIR: confirmar].',
  ] },
  { titulo: '3. Finalidades', cuerpo: ['Autenticarte y controlar tu acceso según tu rol (necesaria).', 'Registrar y auditar el uso de información oficial y proteger la seguridad de la plataforma (necesaria).', 'Atender tus solicitudes de soporte, incidentes y derechos ARCO (necesaria).', 'Estadísticas de uso internas sin identificarte [POR DEFINIR: si aplica].'] },
  { titulo: '4. Base legal', cuerpo: ['[POR DEFINIR: fundamento legal del tratamiento por parte de la dependencia; no se citan leyes ni artículos hasta que lo valide el área jurídica].'] },
  { titulo: '5. Transferencias', cuerpo: ['Autoridades competentes cuando lo exija una disposición legal [POR DEFINIR].', 'Proveedor del modelo de inteligencia artificial: cuando usas funciones de IA, el texto que escribes y los documentos de la solicitud que se consultan se envían a ese proveedor para generar la respuesta [POR DEFINIR: proveedor, país, contrato y garantías].', 'Proveedor de infraestructura en la nube donde se aloja la plataforma [POR DEFINIR].'] },
  { titulo: '6. Conservación', cuerpo: ['Los datos de cuenta se conservan mientras tengas acceso. La bitácora no se puede borrar y se conserva [POR DEFINIR: plazo de conservación]. Las sesiones vencidas se depuran [POR DEFINIR: periodicidad].'] },
  { titulo: '7. Derechos ARCO', cuerpo: ['Tienes derecho a Acceder a tus datos, Rectificarlos, Cancelarlos y Oponerte a su uso. Puedes ejercerlos desde Ajustes → Mis datos (se genera un folio) o ante la unidad de transparencia. El plazo de respuesta es [POR DEFINIR].'] },
  { titulo: '8. Contacto de la unidad de transparencia', cuerpo: ['[POR DEFINIR: nombre de la unidad, domicilio, correo y teléfono].'] },
  { titulo: '9. Cambios al aviso', cuerpo: ['Cualquier cambio se publicará aquí con una nueva versión y fecha, y se te pedirá aceptarlo otra vez.'] },
];
