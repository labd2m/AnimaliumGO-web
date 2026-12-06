import { prisma } from "../integrations/prisma";
import { Animal, Prisma } from "@prisma/client";

export class AnimalRepository {
  async findAll(filters: Prisma.AnimalWhereInput): Promise<Animal[]> {
    return prisma.animal.findMany({
      where: filters,
      include: { retangulos: true },
    });
  }

  async findById(idAnimal: number): Promise<Animal | null> {
    return prisma.animal.findUnique({
      where: { idAnimal },
      include: { retangulos: true },
    });
  }

  async create(data: any, retangulosData: any[]): Promise<Animal> {
    return prisma.animal.create({
      data: {
        ...data,
        retangulos: {
          create: retangulosData,
        },
      },
    });
  }

  async update(
    idAnimal: number,
    data: any,
    retangulosData?: any[],
  ): Promise<Animal> {
    const updatePayload: any = { ...data };

    if (retangulosData) {
      updatePayload.retangulos = {
        deleteMany: {},
        create: retangulosData,
      };
    } else if (updatePayload.retangulos && updatePayload.retangulos.create) {
      updatePayload.retangulos.deleteMany = {};
    }

    return prisma.animal.update({
      where: { idAnimal },
      data: updatePayload,
      include: { retangulos: true },
    });
  }

  async delete(idAnimal: number): Promise<Animal> {
    return prisma.animal.delete({
      where: { idAnimal },
    });
  }
}
