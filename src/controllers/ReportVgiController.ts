import { Response } from "express";
import { ReportVgiError, ReportVgiService } from "../services/ReportVgiService";
import { AuthenticatedRequest } from "../middlewares/authMiddleware";

const reportVgiService = new ReportVgiService();

// 404/409/422 vêm do service; demais falhas continuam como 400
const statusDoErro = (error: unknown) =>
  error instanceof ReportVgiError ? error.status : 400;

export class ReportVgiController {
  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId as string;
      const file = req.file;

      const formattedData = {
        idAnimalSugerido: parseInt(req.body.idAnimalSugerido, 10),
        latitude: parseFloat(req.body.latitude),
        longitude: parseFloat(req.body.longitude),
      };

      if (
        isNaN(formattedData.idAnimalSugerido) ||
        isNaN(formattedData.latitude) ||
        isNaN(formattedData.longitude)
      ) {
        res
          .status(400)
          .json({ error: "Dados de identificação ou localização inválidos." });
        return;
      }

      const report = await reportVgiService.createReport(
        userId,
        formattedData,
        file,
      );
      res.status(201).json(report);
    } catch (error: any) {
      res
        .status(statusDoErro(error))
        .json({ error: "Erro ao enviar VGI.", details: error.message });
    }
  }

  async getAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const reports = await reportVgiService.getAllReports();
      res.status(200).json(reports);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar reports.", details: error.message });
    }
  }

  // Relatos aprovados (idReport, espécie e coordenadas) para o sorteio feito no app
  async getAprovados(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const relatos = await reportVgiService.getApprovedSummary();
      res.status(200).json(relatos);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar relatos aprovados.", details: error.message });
    }
  }

  async getMine(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const reports = await reportVgiService.getMyReports(req.userId as string);
      res.status(200).json(reports);
    } catch (error: any) {
      res
        .status(500)
        .json({
          error: "Erro ao buscar seus reports.",
          details: error.message,
        });
    }
  }

  async updateStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const report = await reportVgiService.validateReport(id, req.body.status);
      res.status(200).json(report);
    } catch (error: any) {
      res
        .status(statusDoErro(error))
        .json({ error: "Erro ao atualizar report.", details: error.message });
    }
  }
}
