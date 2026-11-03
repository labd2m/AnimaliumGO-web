import { ReportVgiRepository } from "../repositories/ReportVgiRepository";
import { UploadService } from "./UploadService";

export class ReportVgiService {
  private repository: ReportVgiRepository;
  private uploadService: UploadService;

  constructor() {
    this.repository = new ReportVgiRepository();
    this.uploadService = new UploadService();
  }

  async createReport(userId: string, data: any, file?: Express.Multer.File) {
    if (!file) {
      throw new Error("A foto do animal é obrigatória para o reporte VGI.");
    }

    const fotoUrl = await this.uploadService.uploadImage(file, "vgi-fotos");

    const reportData = {
      usuarioId: userId,
      idAnimalSugerido: data.idAnimalSugerido,
      fotoReal: fotoUrl,
      latitude: data.latitude,
      longitude: data.longitude,
      status: "Pendente",
    };

    return this.repository.create(reportData);
  }

  async getAllReports() {
    return this.repository.findAll();
  }

  async validateReport(idReport: number, status: string) {
    if (!["APROVADO", "REJEITADO"].includes(status)) {
      throw new Error("Status inválido. Use APROVADO ou REJEITADO.");
    }
    return this.repository.updateStatus(idReport, status);
  }
}
