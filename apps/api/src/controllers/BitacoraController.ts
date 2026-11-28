import type { Request, Response } from 'express';
import { BitacoraModel } from '../models/BitacoraModel';
import { BitacoraService } from '../services/BitacoraService';

/** CONTROL_INTERNO solo ve su dependencia. El ADMIN (global) puede elegir una con ?dependenciaId= (incluida SISTEMA). */
const cadena = (req: Request) =>
  req.user!.rol === 'ADMIN' && typeof req.query.dependenciaId === 'string' ? req.query.dependenciaId : req.user!.dependenciaId;

export const BitacoraController = {
  async list(req: Request, res: Response) {
    const filas = await BitacoraModel.list(cadena(req));
    res.json(filas.map((f) => ({ id: f.id, accion: f.accion, entidad: f.entidad, entidadId: f.entidadId, datos: f.datos, usuarioId: f.usuarioId, creadoEn: f.creadoEn, hash: f.hash.slice(0, 12) })));
  },
  async verificar(req: Request, res: Response) {
    res.json(await BitacoraService.verificar(cadena(req)));
  },
};
