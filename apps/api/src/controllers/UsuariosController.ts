import type { Request, Response } from 'express';
import { CambiarRolSchema, DependenciaCrearSchema, UsuarioCrearSchema } from '@licitaia/shared';
import { parse } from '../middlewares/validate';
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
  async listarDependencias(_req: Request, res: Response) {
    res.json(await S.listarDependencias());
  },
  async crearDependencia(req: Request, res: Response) {
    res.status(201).json(await S.crearDependencia(parse(DependenciaCrearSchema, req.body)));
  },
};
