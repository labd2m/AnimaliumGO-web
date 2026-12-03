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
        // "troca" = espécie recebida de outro jogador por Bluetooth (ver CaptureService);
        // ausente = catalogação no mapa. Ovos chocam no próprio servidor (OvoService).
        origem: req.body.origem === "troca" ? ("troca" as const) : undefined,
        idUsuarioParceiro:
          typeof req.body.idUsuarioParceiro === "string" ? req.body.idUsuarioParceiro : undefined,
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

  async getMyRecords(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const registros = await captureService.getMeusRegistros(req.userId as string);
      res.status(200).json(registros);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar os registros do Diário.", details: error.message });
    }
  }
}
