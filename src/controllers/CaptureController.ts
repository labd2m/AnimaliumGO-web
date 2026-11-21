import { Response } from "express";
import { CaptureService } from "../services/CaptureService";
import { AuthenticatedRequest } from "../middlewares/authMiddleware";

const captureService = new CaptureService();

export class CaptureController {
  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId as string;

      const formattedData = {
        idAnimal: parseInt(req.body.idAnimal, 10),
        latitude: parseFloat(req.body.latitude),
        longitude: parseFloat(req.body.longitude),
        // "ovo" = animal chocado de um ovo (ver CaptureService); ausente = captura no mapa
        origem: req.body.origem === "ovo" ? ("ovo" as const) : undefined,
      };

      if (
        isNaN(formattedData.idAnimal) ||
        isNaN(formattedData.latitude) ||
        isNaN(formattedData.longitude)
      ) {
        res
          .status(400)
          .json({ error: "Dados de identificação ou localização inválidos." });
        return;
      }

      const capture = await captureService.createCapture(userId, formattedData);
      res.status(201).json(capture);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao registrar captura.", details: error.message });
    }
  }

  async getMine(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const animals = await captureService.getMyCapturedAnimals(
        req.userId as string,
      );
      res.status(200).json(animals);
    } catch (error: any) {
      res
        .status(500)
        .json({
          error: "Erro ao buscar suas capturas.",
          details: error.message,
        });
    }
  }
}
