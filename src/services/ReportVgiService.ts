import { ReportVgiRepository } from "../repositories/ReportVgiRepository";
import { UploadService } from "./UploadService";
import { UserService, XP_BY_ACTION } from "./UserService";

// Nível a partir do qual o relato do jogador é aprovado sem passar por um ADM
export const NIVEL_AUTO_APROVACAO_VGI = 10;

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

    // Só espécies que o jogador já obteve. Valida antes do upload; o 422 faz o app descartar o relato da fila.
    if (!(await this.repository.userHasCaptured(userId, data.idAnimalSugerido))) {
      throw new ReportVgiError("Você ainda não obteve esta espécie.", 422);
    }

    const fotoUrl = await this.uploadService.uploadImage(file, "vgi-fotos");

    // Jogador experiente (nível 10+) tem o relato aprovado na hora; o ADM ainda pode rejeitar depois.
    const autor = await this.userService.getUserById(userId);
    const aprovadoAutomaticamente = (autor?.nivel ?? 1) >= NIVEL_AUTO_APROVACAO_VGI;

    const reportData = {
      usuarioId: userId,
      idAnimalSugerido: data.idAnimalSugerido,
      fotoReal: fotoUrl,
      latitude: data.latitude,
      longitude: data.longitude,
      status: aprovadoAutomaticamente ? "Aprovado" : "Pendente",
      aprovadoAutomaticamente,
    };

    const report = await this.repository.create(reportData);
    if (aprovadoAutomaticamente) {
      await this.userService.grantXp(userId, XP_BY_ACTION.vgiAprovado);
    }
    return report;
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

    if (report.status === status) {
      throw new ReportVgiError(`Relato já está ${status}.`, 409);
    }

    // Pendente vale 200. Reverter uma decisão desfaz o XP dela e aplica o da nova (400),
    // deixando o autor como se a nova decisão tivesse sido a primeira.
    const xp =
      report.status === "Pendente"
        ? XP_BY_ACTION.vgiAprovado
        : XP_BY_ACTION.vgiAprovado + XP_BY_ACTION.vgiRejeitado;

    // Só muda se o status ainda for o lido acima (atômico): o XP nunca é aplicado duas vezes.
    const changed = await this.repository.updateStatusIf(idReport, report.status, status);
    if (!changed) {
      throw new ReportVgiError(
        "O relato foi alterado por outro administrador. Recarregue a página.",
        409,
      );
    }

    if (status === "Aprovado") {
      await this.userService.grantXp(report.usuarioId, xp);
    } else {
      await this.userService.removeXp(report.usuarioId, xp);
    }

    return { ...report, status, aprovadoAutomaticamente: false };
  }
}
