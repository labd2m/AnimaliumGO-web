import { Response } from "express";
import { OvoError, OvoService } from "../services/OvoService";
import { AuthenticatedRequest } from "../middlewares/authMiddleware";

const ovoService = new OvoService();

// 400/404/409 vêm do service; o resto é erro inesperado
const responderErro = (res: Response, error: any, mensagem: string) => {
  const status = error instanceof OvoError ? error.status : 500;
  res.status(status).json({ error: mensagem, details: error.message });
};

export class OvoController {
  async getMine(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      res.status(200).json(await ovoService.listarMeus(req.userId as string));
    } catch (error: any) {
      responderErro(res, error, "Erro ao buscar seus ovos.");
    }
  }

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      res.status(201).json(await ovoService.pegarOvo(req.userId as string));
    } catch (error: any) {
      responderErro(res, error, "Erro ao pegar o ovo.");
    }
  }

  async incubar(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const idOvo = parseInt(req.params.id as string, 10);
      res.status(200).json(await ovoService.incubar(req.userId as string, idOvo));
    } catch (error: any) {
      responderErro(res, error, "Erro ao incubar o ovo.");
    }
  }

  async caminhada(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { km, latitude, longitude } = req.body ?? {};
      res
        .status(200)
        .json(await ovoService.registrarCaminhada(req.userId as string, km, latitude, longitude));
    } catch (error: any) {
      responderErro(res, error, "Erro ao registrar a caminhada.");
    }
  }
}
