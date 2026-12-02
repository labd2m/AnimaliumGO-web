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
        usuario: { select: { id: true, nome: true } },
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

  // Atualiza só se ainda estiver Pendente (condição no próprio UPDATE). true = mudou.
  async updateStatusIfPending(idReport: number, status: string): Promise<boolean> {
    const { count } = await prisma.reportVGI.updateMany({
      where: { idReport, status: "Pendente" },
      data: { status },
    });
    return count === 1;
  }

  // O usuário já obteve esta espécie (captura ou ovo)? Capturada implica cadastrada (FK com cascade).
  async userHasCaptured(usuarioId: string, idAnimal: number): Promise<boolean> {
    const total = await prisma.animalUsuario.count({
      where: { usuarioId, idAnimal },
    });
    return total > 0;
  }
}
