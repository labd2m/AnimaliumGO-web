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

  async getMyReports(userId: string) {
    if (!userId) throw new Error("ID do usuário é obrigatório.");
    return this.repository.findByUsuario(userId);
  }

  async validateReport(idReport: number, status: string) {
    if (isNaN(idReport)) throw new Error("ID inválido.");
    if (!["Aprovado", "Rejeitado"].includes(status)) {
      throw new Error("Status inválido. Use Aprovado ou Rejeitado.");
    }
    return this.repository.updateStatus(idReport, status);
  }
}
