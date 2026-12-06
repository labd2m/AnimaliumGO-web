import { Response } from "express";
import { RotaError, RotaService } from "../services/RotaService";
import { AuthenticatedRequest } from "../middlewares/authMiddleware";

const rotaService = new RotaService();

export class RotaController {
  async getRota(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      res.status(200).json(await rotaService.rotaAPe(req.query.origem, req.query.destino));
    } catch (error: any) {
      const status = error instanceof RotaError ? error.status : 500;
      res.status(status).json({ error: "Erro ao obter a rota.", details: error.message });
    }
  }
}
