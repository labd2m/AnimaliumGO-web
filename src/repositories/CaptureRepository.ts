import { prisma } from "../integrations/prisma";
import { AnimalUsuario } from "@prisma/client";

export class CaptureRepository {
  async create(data: any): Promise<AnimalUsuario> {
    return prisma.animalUsuario.create({
      data,
      include: { animal: true },
    });
  }
}
