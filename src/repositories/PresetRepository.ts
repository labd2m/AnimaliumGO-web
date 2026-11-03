import { prisma } from "../integrations/prisma";
import { Prisma, PresetHabitat } from "@prisma/client";

type PresetComRetangulos = Prisma.PresetHabitatGetPayload<{
  include: { retangulos: true };
}>;

export class PresetRepository {
  async findAll(): Promise<PresetComRetangulos[]> {
    return prisma.presetHabitat.findMany({
      include: { retangulos: true },
    });
  }

  async findById(idPreset: number): Promise<PresetComRetangulos | null> {
    return prisma.presetHabitat.findUnique({
      where: { idPreset },
      include: { retangulos: true },
    });
  }

  async create(data: any, retangulosData: any[]): Promise<PresetComRetangulos> {
    return prisma.presetHabitat.create({
      data: {
        nome: data.nome,
        retangulos: {
          create: retangulosData,
        },
      },
      include: { retangulos: true },
    });
  }

  async delete(idPreset: number): Promise<PresetHabitat> {
    return prisma.presetHabitat.delete({
      where: { idPreset },
    });
  }
}
