import type { Request, Response } from 'express';
import { HttpError } from '../lib/errors';
import { ArchivoService } from '../services/ArchivoService';

const id = (req: Request) => String(req.params.id);
const dep = (req: Request) => req.user!.dependenciaId;

export const ArchivosController = {
  async listar(req: Request, res: Response) {
    res.json(await ArchivoService.listar(id(req), dep(req)));
  },
  async subir(req: Request, res: Response) {
    if (!req.file) throw new HttpError(422, 'Elige un archivo PDF');
    res.status(201).json(await ArchivoService.subir(req.user!, id(req), req.file));
  },
  async estado(req: Request, res: Response) {
    res.json(await ArchivoService.estado(id(req), dep(req)));
  },
  async paginas(req: Request, res: Response) {
    res.json(await ArchivoService.paginas(id(req), dep(req)));
  },
  async reintentar(req: Request, res: Response) {
    res.json(await ArchivoService.reintentar(id(req), req.user!));
  },
  async descargar(req: Request, res: Response) {
    const { nombre, buffer } = await ArchivoService.descargar(id(req), dep(req));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(nombre)}`);
    res.send(buffer);
  },
};
