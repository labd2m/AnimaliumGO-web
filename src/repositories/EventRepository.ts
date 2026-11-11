import { prisma } from "../integrations/prisma";
import { Evento } from "@prisma/client";

export class EventRepository {
  async findAll(): Promise<Evento[]> {
    return prisma.evento.findMany({
      include: {
        animais: {
          include: { animal: true },
        },
        retangulos: true,
      },
    });
  }

  async findActive(now: Date): Promise<Evento[]> {
    return prisma.evento.findMany({
      where: {
        dataInicio: { lte: now },
        dataFim: { gte: now },
      },
      include: {
        animais: {
          include: { animal: true },
        },
        retangulos: true,
      },
    });
  }

  async findById(idEvento: number): Promise<Evento | null> {
    return prisma.evento.findUnique({
      where: { idEvento },
      include: {
        animais: {
          include: { animal: true },
        },
        retangulos: true,
      },
    });
  }

  async create(data: any): Promise<Evento> {
    return prisma.evento.create({
      data: {
        nome: data.nome,
        dataInicio: data.dataInicio,
        dataFim: data.dataFim,
        animais: {
          create: data.animais || [],
        },
        retangulos: {
          create: data.retangulos || [],
        },
      },
      include: {
        animais: { include: { animal: true } },
        retangulos: true,
      },
    });
  }

  async update(idEvento: number, data: any): Promise<Evento> {
    const updateData: any = {};

    if (data.nome !== undefined) updateData.nome = data.nome;
    if (data.dataInicio !== undefined) updateData.dataInicio = data.dataInicio;
    if (data.dataFim !== undefined) updateData.dataFim = data.dataFim;

    if (data.animais) {
      updateData.animais = {
        deleteMany: {},
        create: data.animais,
      };
    }

    if (data.retangulos) {
      updateData.retangulos = {
        deleteMany: {},
        create: data.retangulos,
      };
    }

    return prisma.evento.update({
      where: { idEvento },
      data: updateData,
      include: {
        animais: { include: { animal: true } },
        retangulos: true,
      },
    });
  }

  async delete(idEvento: number): Promise<Evento> {
    return prisma.evento.delete({
      where: { idEvento },
    });
  }
}
