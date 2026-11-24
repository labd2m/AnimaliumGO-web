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

  async animalExists(idAnimal: number): Promise<boolean> {
    const animal = await prisma.animal.findUnique({
      where: { idAnimal },
      select: { idAnimal: true },
    });
    return animal != null;
  }
}
