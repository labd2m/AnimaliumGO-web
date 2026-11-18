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

  async updateStatus(idReport: number, status: string): Promise<ReportVGI> {
    return prisma.reportVGI.update({
      where: { idReport },
      data: { status },
    });
  }
}
