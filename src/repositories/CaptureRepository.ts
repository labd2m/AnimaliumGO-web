import { prisma } from "../integrations/prisma";
import { Animal, AnimalUsuario } from "@prisma/client";

export class CaptureRepository {
  async create(data: any): Promise<AnimalUsuario> {
    return prisma.animalUsuario.create({
      data,
      include: { animal: true },
    });
  }

  async findCapturedAnimalsByUser(usuarioId: string): Promise<Animal[]> {
    return prisma.animal.findMany({
      where: { capturas: { some: { usuarioId } } },
      include: { retangulos: true },
    });
  }

  async isWithinAnimalArea(
    idAnimal: number,
    lat: number,
    lng: number,
    dLat: number,
    dLng: number,
  ): Promise<boolean> {
    const insideRectangle = await prisma.retanguloEnvolvente.count({
      where: {
        idAnimal,
        lat_sw: { lte: lat },
        lat_ne: { gte: lat },
        lng_sw: { lte: lng },
        lng_ne: { gte: lng },
      },
    });
    if (insideRectangle > 0) return true;

    const nearApprovedVgi = await prisma.reportVGI.count({
      where: {
        idAnimalSugerido: idAnimal,
        status: "Aprovado",
        latitude: { gte: lat - dLat, lte: lat + dLat },
        longitude: { gte: lng - dLng, lte: lng + dLng },
      },
    });
    return nearApprovedVgi > 0;
  }
}
