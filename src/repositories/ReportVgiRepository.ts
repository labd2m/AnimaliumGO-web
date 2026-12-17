import { prisma } from "../integrations/prisma";
import { ReportVGI } from "@prisma/client";

export class ReportVgiRepository {
  async create(data: any): Promise<ReportVGI> {
    return prisma.reportVGI.create({
      data,
      include: { animal: true },
    });
  }

  async findAll(): Promise<ReportVGI[]> {
    return prisma.reportVGI.findMany({
      include: {
        animal: true,
        usuario: { select: { id: true, nome: true, nivel: true } },
      },
      orderBy: { dtReport: "desc" },
    });
  }

  // Relatos aprovados, só com o necessário para o sorteio do app (sem foto e sem autor)
  async findAprovadosResumo() {
    return prisma.reportVGI.findMany({
      where: { status: "Aprovado" },
      select: { idReport: true, idAnimalSugerido: true, latitude: true, longitude: true },
    });
  }

  async findByUsuario(usuarioId: string): Promise<ReportVGI[]> {
    return prisma.reportVGI.findMany({
      where: { usuarioId },
      include: { animal: true },
      orderBy: { dtReport: "desc" },
    });
  }

  async findById(idReport: number): Promise<ReportVGI | null> {
    return prisma.reportVGI.findUnique({
      where: { idReport },
    });
  }

  // Atualiza só se o status ainda for fromStatus (condição no próprio UPDATE). true = mudou.
  // Decisão manual: tira a marca de aprovado automaticamente.
  async updateStatusIf(idReport: number, fromStatus: string, toStatus: string): Promise<boolean> {
    const { count } = await prisma.reportVGI.updateMany({
      where: { idReport, status: fromStatus },
      data: { status: toStatus, aprovadoAutomaticamente: false },
    });
    return count === 1;
  }

  // O usuário já tem esta espécie no Diário (captura, ovo ou troca)?
  async userHasCaptured(usuarioId: string, idAnimal: number): Promise<boolean> {
    const total = await prisma.animalUsuario.count({
      where: { usuarioId, idAnimal },
    });
    return total > 0;
  }
}
