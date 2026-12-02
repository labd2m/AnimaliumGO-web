import { ReportVgiRepository } from "../repositories/ReportVgiRepository";
import { UploadService } from "./UploadService";
import { UserService, XP_BY_ACTION } from "./UserService";

// Erro com o status HTTP que o controller deve devolver
export class ReportVgiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export class ReportVgiService {
  private repository: ReportVgiRepository;
  private uploadService: UploadService;
  private userService: UserService;

  constructor() {
    this.repository = new ReportVgiRepository();
    this.uploadService = new UploadService();
    this.userService = new UserService();
  }

  async createReport(userId: string, data: any, file?: Express.Multer.File) {
    if (!file) {
      throw new Error("A foto do animal é obrigatória para o reporte VGI.");
    }

    // Só espécies que o jogador já obteve (a busca do app mostra só essas). Valida antes do
    // upload (não deixa foto órfã no bucket). 422 = o app descarta o relato da fila offline
    // em vez de reenviá-lo para sempre.
    if (!(await this.repository.userHasCaptured(userId, data.idAnimalSugerido))) {
      throw new ReportVgiError("Você ainda não obteve esta espécie.", 422);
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

  async getApprovedSummary() {
    return this.repository.findAprovadosResumo();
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

    const report = await this.repository.findById(idReport);
    if (!report) throw new ReportVgiError("Relato não encontrado.", 404);

    // Só sai de "Pendente", e de forma atômica: duas aprovações simultâneas ou um
    // Aprovado → Rejeitado → Aprovado não concedem o XP duas vezes.
    const changed = await this.repository.updateStatusIfPending(idReport, status);
    if (!changed) throw new ReportVgiError("Relato já validado.", 409);

    // Aprovado dá XP ao autor; rejeitado tira a mesma quantidade (pode baixar o nível).
    // Como o status só sai de "Pendente" uma vez, ganho ou perda acontecem uma única vez.
    if (status === "Aprovado") {
      await this.userService.grantXp(report.usuarioId, XP_BY_ACTION.vgiAprovado);
    } else {
      await this.userService.removeXp(report.usuarioId, XP_BY_ACTION.vgiRejeitado);
    }

    return { ...report, status };
  }
}
