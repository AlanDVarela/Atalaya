import type { Request, Response } from 'express';
import { CambiarRolSchema, DependenciaCrearSchema, DependenciaEditarSchema, UsuarioCrearSchema, UsuarioEditarSchema } from '@licitaia/shared';
import { ESTADOS_TRAMITE } from '@licitaia/shared';
import { z } from 'zod';
import { HttpError } from '../lib/errors';
import { parse } from '../middlewares/validate';
import { CuentaService } from '../services/CuentaService';
import { UsuarioAdminService as S } from '../services/UsuarioAdminService';

const id = (req: Request) => String(req.params.id);
const actor = (req: Request) => req.user!.id;

export const UsuariosController = {
  async listar(req: Request, res: Response) {
    res.json(await S.listar(typeof req.query.dependenciaId === 'string' ? req.query.dependenciaId : undefined));
  },
  async crear(req: Request, res: Response) {
    res.status(201).json(await S.crear(actor(req), parse(UsuarioCrearSchema, req.body)));
  },
  async cambiarRol(req: Request, res: Response) {
    res.json(await S.cambiarRol(actor(req), id(req), parse(CambiarRolSchema, req.body).rol));
  },
  async desactivar(req: Request, res: Response) {
    res.json(await S.desactivar(actor(req), id(req)));
  },
  async reactivar(req: Request, res: Response) {
    res.json(await S.reactivar(actor(req), id(req)));
  },
  async restablecerPassword(req: Request, res: Response) {
    res.json(await S.restablecerPassword(actor(req), id(req)));
  },
  async tramites(_req: Request, res: Response) {
    res.json(await CuentaService.tramitesTodos());
  },
  async estadoTramite(req: Request, res: Response) {
    const { estado } = parse(z.object({ estado: z.enum(ESTADOS_TRAMITE) }), req.body);
    if (!ESTADOS_TRAMITE.includes(estado)) throw new HttpError(422, 'Estado no válido');
    await CuentaService.estadoTramite(req.user!, id(req), estado);
    res.status(204).end();
  },
  async subirFoto(req: Request, res: Response) {
    res.json(await S.subirFoto(actor(req), id(req), req.file?.buffer));
  },
  async quitarFoto(req: Request, res: Response) {
    res.json(await S.quitarFoto(actor(req), id(req)));
  },
  async foto(req: Request, res: Response) {
    const f = await S.foto(req.user!, id(req));
    res.set({ 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', ETag: `"${f.version}"` });
    res.send(f.buffer);
  },
  async editar(req: Request, res: Response) {
    res.json(await S.editar(actor(req), id(req), parse(UsuarioEditarSchema, req.body)));
  },
  async cerrarSesiones(req: Request, res: Response) {
    res.json(await S.cerrarSesiones(actor(req), id(req)));
  },
  async resumen(_req: Request, res: Response) {
    res.json(await S.resumen());
  },
  async editarDependencia(req: Request, res: Response) {
    res.json(await S.editarDependencia(id(req), parse(DependenciaEditarSchema, req.body)));
  },
  async listarDependencias(_req: Request, res: Response) {
    res.json(await S.listarDependencias());
  },
  async crearDependencia(req: Request, res: Response) {
    res.status(201).json(await S.crearDependencia(parse(DependenciaCrearSchema, req.body)));
  },
};
