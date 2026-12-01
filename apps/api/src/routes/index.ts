import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { AuthController } from '../controllers/AuthController';
import { BitacoraController } from '../controllers/BitacoraController';
import { DocumentosController } from '../controllers/DocumentosController';
import { ArchivosController } from '../controllers/ArchivosController';
import { IaChatController } from '../controllers/IaChatController';
import { UsuariosController } from '../controllers/UsuariosController';
import { MatrizController } from '../controllers/MatrizController';
import { IaController } from '../controllers/IaController';
import { ProcedimientosController } from '../controllers/ProcedimientosController';
import { env } from '../config/env';
import { requireAuth, requireAuthPermisivo } from '../middlewares/auth';
import { requierePermiso } from '../middlewares/requierePermiso';

export const routes = Router();

routes.get('/health', (_req, res) => res.json({ ok: true }));

// Auth
// Límite por IP como segunda barrera (el límite principal es por correo + IP, en AuthService).
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: 100, standardHeaders: true, legacyHeaders: false, skip: () => env.NODE_ENV === 'test',
});
routes.post('/auth/login', loginLimiter, AuthController.login);
routes.post('/auth/refresh', AuthController.refresh);
routes.post('/auth/logout', AuthController.logout);
routes.get('/auth/me', requireAuthPermisivo, AuthController.me);
routes.post('/auth/cambiar-password', requireAuthPermisivo, AuthController.cambiarPassword);
// Aceptar los documentos legales se puede hacer antes de poder usar el resto de la plataforma.
routes.post('/auth/aceptar-legal', requireAuthPermisivo, AuthController.aceptarLegal);

// Todo lo demás requiere sesión
routes.use(requireAuth);

const ver = requierePermiso('procedimiento:ver');

// Mi cuenta: preferencias, sesiones, mis datos y trámites (cualquier rol; solo lo propio)
routes.put('/auth/preferencias', AuthController.guardarPreferencias);
routes.get('/auth/sesiones', AuthController.sesiones);
routes.post('/auth/sesiones/cerrar-otras', AuthController.cerrarOtras);
routes.delete('/auth/sesiones/:id', AuthController.cerrarSesionRemota);
routes.get('/auth/mis-datos', AuthController.misDatos);
routes.get('/tramites', AuthController.tramites);
routes.post('/tramites', AuthController.crearTramite);

// Administración (solo ADMIN)
const admin = requierePermiso('usuarios:gestionar');
routes.get('/usuarios', admin, UsuariosController.listar);
routes.post('/usuarios', admin, UsuariosController.crear);
const subirFoto = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
routes.put('/usuarios/:id/foto', admin, subirFoto.single('foto'), UsuariosController.subirFoto);
routes.delete('/usuarios/:id/foto', admin, UsuariosController.quitarFoto);
routes.get('/usuarios/:id/foto', UsuariosController.foto);
routes.get('/admin/tramites', admin, UsuariosController.tramites);
routes.patch('/admin/tramites/:id', admin, UsuariosController.estadoTramite);
routes.get('/admin/resumen', admin, UsuariosController.resumen);
routes.patch('/usuarios/:id', admin, UsuariosController.editar);
routes.post('/usuarios/:id/cerrar-sesiones', admin, UsuariosController.cerrarSesiones);
routes.patch('/usuarios/:id/rol', admin, UsuariosController.cambiarRol);
routes.post('/usuarios/:id/desactivar', admin, UsuariosController.desactivar);
routes.post('/usuarios/:id/reactivar', admin, UsuariosController.reactivar);
routes.post('/usuarios/:id/restablecer-password', admin, UsuariosController.restablecerPassword);
routes.get('/dependencias', requierePermiso('dependencias:gestionar'), UsuariosController.listarDependencias);
routes.post('/dependencias', requierePermiso('dependencias:gestionar'), UsuariosController.crearDependencia);
routes.patch('/dependencias/:id', requierePermiso('dependencias:gestionar'), UsuariosController.editarDependencia);

routes.get('/procedimientos', ver, ProcedimientosController.list);
routes.post('/procedimientos', requierePermiso('procedimiento:crear'), ProcedimientosController.create);
routes.get('/procedimientos/:id', ver, ProcedimientosController.get);
routes.patch('/procedimientos/:id/clasificacion', requierePermiso('procedimiento:editar'), ProcedimientosController.clasificar);
routes.put('/procedimientos/:id/cuestionario/:paso', requierePermiso('procedimiento:editar'), ProcedimientosController.guardarPaso);
routes.get('/procedimientos/:id/alertas', ver, ProcedimientosController.alertas);
routes.post('/procedimientos/:id/documentos/:tipo', requierePermiso('documento:generar'), DocumentosController.generar);

// Evaluación de propuestas (área técnica)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
routes.get('/procedimientos/:id/matriz', ver, MatrizController.get);
routes.post('/procedimientos/:id/licitantes', requierePermiso('evaluacion:gestionar'), MatrizController.agregarLicitante);
routes.post('/licitantes/:id/propuestas', requierePermiso('evaluacion:gestionar'), upload.single('archivo'), MatrizController.subirPropuesta);
routes.get('/propuestas/:id/archivo', ver, MatrizController.descargar);
routes.put('/procedimientos/:id/matriz/celdas', requierePermiso('evaluacion:gestionar'), MatrizController.actualizarCelda);
routes.post('/procedimientos/:id/matriz/confirmar-sugerencias', requierePermiso('evaluacion:gestionar'), MatrizController.confirmarSugerencias);

routes.get('/documentos/:id', ver, DocumentosController.get);
routes.get('/documentos/:id/exportar', ver, DocumentosController.exportar);
routes.get('/documentos/:id/preview', ver, DocumentosController.preview);
routes.post('/documentos/:id/transiciones', requierePermiso('documento:transicionar'), DocumentosController.transicion); // el rol se valida en WorkflowService

routes.post('/ia/redactar', requierePermiso('ia:redactar'), IaController.redactar);

// Archivos de un procedimiento (PDF con OCR) y asistente de IA
const subirPdf = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 1 } });
routes.get('/procedimientos/:id/archivos', ver, ArchivosController.listar);
routes.post('/procedimientos/:id/archivos', requierePermiso('archivo:subir'), subirPdf.single('archivo'), ArchivosController.subir);
routes.get('/archivos/:id/estado', ver, ArchivosController.estado);
routes.get('/archivos/:id/paginas', ver, ArchivosController.paginas);
routes.get('/archivos/:id/paginas/:n/imagen', ver, ArchivosController.imagen);
routes.get('/archivos/:id/descargar', ver, ArchivosController.descargar);
routes.post('/archivos/:id/ocr', requierePermiso('archivo:subir'), ArchivosController.reintentar);
routes.post('/procedimientos/:id/importacion', requierePermiso('ia:importar'), IaChatController.importar);
routes.get('/procedimientos/:id/ia/entrevista', requierePermiso('ia:importar'), IaChatController.entrevistaEstado);
routes.post('/procedimientos/:id/ia/entrevista', requierePermiso('ia:importar'), IaChatController.entrevistaMensaje);
routes.delete('/procedimientos/:id/ia/entrevista', requierePermiso('ia:importar'), IaChatController.entrevistaReiniciar);
routes.delete('/procedimientos/:id/importacion', requierePermiso('ia:importar'), IaChatController.descartarImportacion);
routes.post('/ia/asistente', requierePermiso('ia:usar'), IaChatController.asistente);
routes.post('/ia/asistente/cancelar', requierePermiso('ia:usar'), IaChatController.cancelarAsistente);
routes.get('/ia/asistente/mensajes', requierePermiso('ia:usar'), IaChatController.asistenteHistorial);
routes.delete('/ia/asistente/mensajes', requierePermiso('ia:usar'), IaChatController.asistenteLimpiar);
routes.get('/ia/estado', requierePermiso('ia:usar'), IaChatController.estado);
routes.get('/ia/preguntas', requierePermiso('ia:usar'), IaChatController.preguntas);
routes.post('/ia/chat', requierePermiso('ia:usar'), IaChatController.chat);
routes.get('/ia/mensajes', requierePermiso('ia:usar'), IaChatController.historial);
routes.delete('/ia/mensajes', requierePermiso('ia:usar'), IaChatController.limpiarHistorial);
routes.get('/ia/uso', requierePermiso('ia:uso'), IaChatController.uso);

routes.get('/bitacora', requierePermiso('bitacora:ver'), BitacoraController.list);
routes.get('/bitacora/verificar', requierePermiso('bitacora:ver'), BitacoraController.verificar);
