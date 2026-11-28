import type { Request, Response } from 'express';
import { z } from 'zod';
import { parse } from '../middlewares/validate';
import { ChatIaService } from '../services/ChatIaService';
import { GastoIaService } from '../services/GastoIaService';
import { env } from '../config/env';
import { cancelar, liberar, registrar } from '../lib/cancelaciones';
import { AsistenteGeneralService } from '../services/AsistenteGeneralService';
import { ImportacionIaService } from '../services/ImportacionIaService';

const ChatSchema = z.object({
  procedimientoId: z.string().min(1),
  preguntaId: z.string().optional(),
  mensaje: z.string().max(1000, 'La pregunta no puede pasar de 1000 caracteres').optional(),
  archivoId: z.string().optional(),
  regenerar: z.boolean().optional(),
});

const ImportarSchema = z.object({ archivoId: z.string().min(1) });

const AsistenteSchema = z.object({
  mensaje: z.string().min(1, 'Escribe tu pregunta').max(1000, 'La pregunta no puede pasar de 1000 caracteres'),
  procedimientoId: z.string().optional(),
  /** Identifica la pregunta para poder cancelarla con «Detener». */
  peticionId: z.string().uuid().optional(),
});
const CancelarSchema = z.object({ peticionId: z.string().uuid() });

export const IaChatController = {
  estado(_req: Request, res: Response) {
    res.json({ modo: env.IA_MODO, modelo: env.IA_MODELO });
  },
  async asistente(req: Request, res: Response) {
    const entrada = parse(AsistenteSchema, req.body);
    // Se cancela la llamada al modelo si la persona pulsa «Detener» (por su peticionId) o si se cierra la conexión.
    const ac = registrar(entrada.peticionId, req.user!.id);
    res.on('close', () => { if (!res.writableFinished) ac.abort(); });
    try {
      res.json(await AsistenteGeneralService.preguntar(req.user!, entrada, ac.signal));
    } catch (e) {
      if (ac.signal.aborted) { if (!res.headersSent) res.status(499).json({ error: 'Respuesta detenida', codigo: 'DETENIDA' }); return; }
      throw e;
    } finally {
      liberar(entrada.peticionId);
    }
  },
  cancelarAsistente(req: Request, res: Response) {
    cancelar(parse(CancelarSchema, req.body).peticionId, req.user!.id);
    res.status(204).end();
  },
  async asistenteHistorial(req: Request, res: Response) {
    res.json(await AsistenteGeneralService.historial(req.user!));
  },
  async asistenteLimpiar(req: Request, res: Response) {
    await AsistenteGeneralService.limpiar(req.user!);
    res.status(204).end();
  },
  async importar(req: Request, res: Response) {
    res.json(await ImportacionIaService.extraer(req.user!, String(req.params.id), parse(ImportarSchema, req.body).archivoId));
  },
  async descartarImportacion(req: Request, res: Response) {
    await ImportacionIaService.descartar(req.user!, String(req.params.id));
    res.status(204).end();
  },
  async preguntas(_req: Request, res: Response) {
    res.json(await ChatIaService.preguntas());
  },
  async chat(req: Request, res: Response) {
    res.json(await ChatIaService.chat(req.user!, parse(ChatSchema, req.body)));
  },
  async limpiarHistorial(req: Request, res: Response) {
    await ChatIaService.limpiar(req.user!, String(req.query.procedimientoId ?? ''));
    res.status(204).end();
  },
  async historial(req: Request, res: Response) {
    res.json(await ChatIaService.historial(req.user!, String(req.query.procedimientoId ?? '')));
  },
  async uso(_req: Request, res: Response) {
    res.json(await GastoIaService.resumen());
  },
};
